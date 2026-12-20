/* ==================================================
   ASH-TRA site JavaScript
   assets/js/site.js

   Purpose: lightweight, dependency-free UI helpers
   Sections:
   [Config]        - runtime config and site globals
   [DOM Inject]    - header/footer partial injection
   [Navigation]    - menu toggle and active link highlighting
   [UI Controls]   - FAQs, tabs, forms, WhatsApp helpers
   [EdBot]         - small assistant UI + canned responses
   [Intake]        - HQ school intake
   [Floating Tools] - WhatsApp / EdBot / back-to-top
  ==================================================*/

(function(){
const cfg=window.ASHTRA_CONFIG||{};
const fallbackHeader=`<div class="registration-banner"><div class="registration-banner__inner"><div class="registration-banner__copy"><strong>Brazilian Portuguese programme</strong><span>Get course news and application updates by email.</span></div><form class="registration-banner__form" data-ashtra-intake="interest" method="post"><label class="sr-only" for="registration-email">Email address</label><input id="registration-email" type="email" name="email" maxlength="200" placeholder="Enter your email" required><input type="hidden" name="source" value="Top registration banner"><label><input type="checkbox" required name="consent" value="Yes"> I agree to the <a href="/privacy/">privacy notice</a>.</label><label><input type="checkbox" required name="consent-marketing" value="Yes"> Email me programme updates.</label><button type="submit" disabled>Subscribe</button><p class="form-status" aria-live="polite">Registration is unavailable until secure verification is ready.</p></form></div></div><header class="site-header">
  <div class="site-header__inner container">
    <a class="brand-lockup brand" href="/" aria-label="ASH-TRA Languages Brazil home">
      <img class="brand-lockup__mark" src="/assets/brand/ash-tra-logo.png" alt="ASH-TRA logo mark">
      <span class="brand-lockup__meta">
        <span class="brand-lockup__title">ASH-TRA</span>
        <span class="brand-lockup__tag">LANGUAGE · CULTURE · BELONGING.</span>
      </span>
    </a>
    <button class="site-header__toggle menu-button" type="button" aria-expanded="false" aria-controls="main-navigation" aria-label="Open navigation">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.9"/></svg>
    </button>
    <nav class="site-nav nav" id="main-navigation" aria-label="Primary navigation">
      <div class="site-nav__links">
        <a href="/">Home</a><a href="/about/">About</a><a href="/study/">Study</a><a href="/process/">Process</a><a href="/prices/">Prices</a><a href="/brazil/">Brazil</a><a href="/blog/">Blog</a><a href="/contact/">Contact</a>
      </div>
      <div class="site-nav__cta header-actions"><a class="button button--primary" href="/apply/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg><span>Apply to Study</span></a></div>
    </nav>
  </div>
</header>`;
const fallbackFooter=`<footer class="site-footer footer">
  <div class="site-footer__inner container">
    <div class="site-footer__main surface footer-mega">
      <section class="footer-brand" data-reveal>
        <div class="footer-brand__lockup"><img src="/assets/brand/ash-tra-logo.png" alt="ASH-TRA logo mark"><div><p class="footer-brand__title">ASH-TRA</p><p class="footer-brand__tag">STUDY LANGUAGES. EXPERIENCE BRAZIL.</p></div></div>
        <p class="footer-brand__text">Structured Brazilian Portuguese study for international students, with practical communication, cultural understanding and a stronger sense of belonging in Brazil.</p>
        <div class="footer-brand__actions"><a class="button button--primary" href="/apply/">Apply to Study</a><a class="button button--secondary" href="/consultation/">Book Consultation</a></div>
        <p class="footer-brand__legal"><strong>ASH-TRA</strong><br>CNPJ 46.304.161/0001-70 · Londrina, Paraná<br><a href="mailto:ashtra.hq@gmail.com">ashtra.hq@gmail.com</a> · <a href="https://wa.me/5543991324028">+55 43 99132-4028</a></p>
      </section>
      <section class="footer-sitemap" aria-label="Site atlas"><div class="footer-sitemap__head"><strong>Site Atlas</strong><p>Study Languages. Experience Brazil.</p></div><div class="footer-sitemap__grid"><a class="footer-sitemap__link" href="/"><span>Home</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg></a><a class="footer-sitemap__link" href="/about/"><span>About</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg></a><a class="footer-sitemap__link" href="/values/"><span>Values</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg></a><a class="footer-sitemap__link" href="/mission/"><span>Mission</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg></a><a class="footer-sitemap__link" href="/study/"><span>Study programme</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg></a><a class="footer-sitemap__link" href="/process/"><span>Application process</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg></a><a class="footer-sitemap__link" href="/prices/"><span>Prices</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg></a><a class="footer-sitemap__link" href="/brazil/"><span>Brazil</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg></a><a class="footer-sitemap__link" href="/blog/"><span>Blog</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg></a><a class="footer-sitemap__link" href="/support/"><span>Student support</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg></a><a class="footer-sitemap__link" href="/consultation/"><span>Consultation</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg></a><a class="footer-sitemap__link" href="/apply/"><span>Apply</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg></a><a class="footer-sitemap__link" href="/payments/"><span>Payments</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg></a><a class="footer-sitemap__link" href="/contact/"><span>Contact</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg></a><a class="footer-sitemap__link" href="/faq/"><span>FAQ</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg></a><a class="footer-sitemap__link" href="/accessibility/"><span>Accessibility</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg></a><a class="footer-sitemap__link" href="/privacy/"><span>Privacy</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg></a><a class="footer-sitemap__link" href="/cookies/"><span>Cookies</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg></a><a class="footer-sitemap__link" href="/terms/"><span>Terms</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg></a></div></section>
    </div>
    <div class="site-footer__lower"><span>© <span data-year></span> ASH-TRA.</span><span>Educational, Cultural and Linguistic Support for Immigrants Coming to Brazil.</span></div>
  </div>
</footer>`;
async function inject(sel,url,fallback){const node=document.querySelector(sel);if(!node)return;try{const r=await fetch(url);if(!r.ok)throw new Error();node.innerHTML=await r.text()}catch(e){node.innerHTML=fallback}}
Promise.all([inject('[data-site-header]','/partials/site-header/',fallbackHeader),inject('[data-site-footer]','/partials/site-footer/',fallbackFooter)]).then(()=>{
 const path=location.pathname.replace(/index\.html$/,'');document.querySelectorAll('.site-nav__links a').forEach(a=>{const href=a.getAttribute('href');const active=href==='/'?path==='/':(path===href||path.startsWith(href));if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 const mb=document.querySelector('.menu-button'),nav=document.querySelector('.nav');if(mb&&nav)mb.addEventListener('click',()=>{const open=nav.classList.toggle('is-open');mb.setAttribute('aria-expanded',String(open))});
 document.querySelectorAll('[data-year]').forEach(n=>n.textContent=new Date().getFullYear());
});
document.querySelectorAll('.faq-item button').forEach(btn=>btn.addEventListener('click',()=>{const ans=btn.nextElementSibling;const open=btn.getAttribute('aria-expanded')==='true';btn.setAttribute('aria-expanded',String(!open));ans.hidden=open}));
// tabs
const tabs=[...document.querySelectorAll('[role=tab]')];tabs.forEach(tab=>tab.addEventListener('click',()=>{const group=tab.closest('.term-tabs');group.querySelectorAll('[role=tab]').forEach(t=>t.setAttribute('aria-selected','false'));group.querySelectorAll('[role=tabpanel]').forEach(p=>p.hidden=true);tab.setAttribute('aria-selected','true');document.getElementById(tab.getAttribute('aria-controls')).hidden=false}));
// EdBot
const bot=document.querySelector('.edbot'),openBtn=document.querySelector('.edbot-button'),closeBtn=document.querySelector('[data-edbot-close]'),body=document.querySelector('.edbot-body');
const edbotResponses={programme:['Our programme teaches Brazilian Portuguese through structured lessons, practical communication and cultural learning.','/study/','View full programme'],prices:['Standard tuition is US$25 per scheduled hour. Use the prices page to estimate your plan and request a personalised quote.','/prices/','Estimate your price'],documents:['School documents confirm enrolment, schedule and workload. They do not replace visa advice. Our team can explain which documents you need next.','/process/','See the process'],formats:['We offer online, hybrid and in-person formats. The best option depends on your goals, location and visa path.','/study/#formats','Compare formats'],support:['Support includes arrival help, local guidance and language practice. We do not offer legal or medical advice.','/support/','See support options'],contact:[`The fastest way to reach us is the contact form on the page. Share your question and we will reply with the right next step.`,'/contact/#contact-form','Contact the school']};
function edbotHome(){if(!body)return;body.innerHTML=`<div class="edbot-msg"><strong>Hi, I’m EdBot.</strong><br><span class="edbot-typewriter"></span></div><div class="edbot-options"><button data-edbot="programme">Programme options</button><button data-edbot="prices">Price estimate</button><button data-edbot="documents">School documents</button><button data-edbot="formats">Study formats</button><button data-edbot="support">Student support</button><button data-edbot="contact">Contact ASH-TRA Courses</button></div><p class="edbot-disclaimer">EdBot is a quick helper, not legal or visa advice.</p>`;body.querySelectorAll('[data-edbot]').forEach(b=>b.onclick=()=>edbotAnswer(b.dataset.edbot));const typewriter=body.querySelector('.edbot-typewriter');if(typewriter){const text='Hello, I’m EdBot. I can explain the programme, prices, study formats and support.';let idx=0;typewriter.textContent='';const interval=setInterval(()=>{typewriter.textContent+=text[idx++]||'';if(idx>text.length)clearInterval(interval)},36)}}
function edbotAnswer(key){const r=edbotResponses[key]||edbotResponses.contact;body.innerHTML=`<div class="edbot-msg">${r[0]}</div><div class="edbot-options"><a href="${r[1]}">${r[2]}</a><button data-edbot-home>Back to menu</button><a class="edbot-cta" href="https://wa.me/${cfg.whatsapp}?text=${encodeURIComponent('Hello ASH-TRA Courses, I have a question about '+key+'.')}" target="_blank" rel="noopener">Message on WhatsApp</a></div><p class="edbot-followup">Need a quick answer? Use the contact form or send a WhatsApp message now.</p>`;const homeBtn=body.querySelector('[data-edbot-home]');if(homeBtn)homeBtn.onclick=edbotHome}
if(openBtn&&bot){openBtn.onclick=()=>{bot.classList.toggle('is-open');openBtn.setAttribute('aria-expanded',String(bot.classList.contains('is-open')));if(bot.classList.contains('is-open'))edbotHome()}}if(closeBtn&&bot)closeBtn.onclick=()=>{bot.classList.remove('is-open');openBtn.setAttribute('aria-expanded','false')};
})();


// Consistent floating tools
(function(){const cfg=window.ASHTRA_CONFIG||{};if(document.querySelector('.floating-tools'))return;const message=encodeURIComponent('Hello, I came from ash-tra.com and would like more information about ASH-TRA Courses.');const wrap=document.createElement('div');wrap.className='floating-tools';wrap.innerHTML=`<a class="floating-tool floating-tool--whatsapp" href="https://wa.me/${cfg.whatsapp}?text=${message}" target="_blank" rel="noopener" aria-label="Contact ASH-TRA on WhatsApp"><img src="/assets/icons/whatsapp.svg" alt=""></a><button class="floating-tool floating-tool--edbot" type="button" aria-controls="edbot" aria-expanded="false" aria-label="Open EdBot"><img src="/assets/icons/edbot.svg" alt=""></button><button class="floating-tool floating-tool--top" type="button" aria-label="Back to top"><svg viewBox="0 0 58 58" aria-hidden="true"><circle class="ring-bg" cx="29" cy="29" r="26"/><circle class="ring-progress" cx="29" cy="29" r="26"/></svg><svg class="top-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6"/></svg></button>`;document.body.appendChild(wrap);let bot=document.getElementById('edbot');if(!bot){bot=document.createElement('aside');bot.className='edbot';bot.id='edbot';bot.setAttribute('aria-label','EdBot programme assistant');bot.innerHTML=`<div class="edbot-head"><img src="/assets/icons/edbot.svg" alt=""><strong>EdBot · Programme assistant</strong><button aria-label="Close EdBot" data-edbot-close type="button">×</button></div><div class="edbot-body"></div>`;document.body.appendChild(bot)}const eb=wrap.querySelector('.floating-tool--edbot');const close=bot.querySelector('[data-edbot-close]');const botBody=bot.querySelector('.edbot-body');function home(){botBody.innerHTML=`<div class="edbot-msg"><strong>Hello, I’m EdBot.</strong><br><span class="edbot-typewriter"></span></div><div class="edbot-options"><a href="/study/">Complete programme</a><a href="/prices/">Calculate tuition</a><a href="/process/">Application process</a><a href="/support/">Student support</a><a href="/contact/#contact-form">Contact ASH-TRA Courses</a></div>`;const typewriter=botBody.querySelector('.edbot-typewriter');if(typewriter){const text='Hello, I’m EdBot. I can explain the programme, prices, study formats and support.';let idx=0;typewriter.textContent='';const interval=setInterval(()=>{typewriter.textContent+=text[idx++]||'';if(idx>text.length)clearInterval(interval)},36)}}eb.addEventListener('click',()=>{bot.classList.toggle('is-open');eb.setAttribute('aria-expanded',String(bot.classList.contains('is-open')));if(bot.classList.contains('is-open'))home()});close.addEventListener('click',()=>{bot.classList.remove('is-open');eb.setAttribute('aria-expanded','false')});const top=wrap.querySelector('.floating-tool--top');const ring=top.querySelector('.ring-progress');function progress(){const max=document.documentElement.scrollHeight-innerHeight;const p=max>0?scrollY/max:0;ring.style.strokeDashoffset=String(163.4*(1-p))}addEventListener('scroll',progress,{passive:true});addEventListener('resize',progress);progress();top.addEventListener('click',()=>scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}))})();

document.querySelectorAll('.hero-icon-img[src="/assets/icons/languages.svg"]').forEach(icon=>{icon.src='/assets/brand/ash-tra-logo.png';icon.classList.add('hero-icon-img--logo')});

// HQ intake for the original layout. Public configuration only.
(function () {
  "use strict";
  const config = window.ASHTRA_CONFIG || {};
  const endpoint = config.intakeEndpoint;
  const sitekey = config.turnstileSiteKey;
  const sourceNames = new Set(["contact", "consultation", "application", "interest"]);
  if (!["https://ash-tra.com","https://www.ash-tra.com"].includes(location.origin) || !endpoint || !sitekey || !/^https:\/\/girhytnjqizlklfpynkk\.supabase\.co\/functions\/v1\/intake$/.test(endpoint)) {
    console.warn("ASH-TRA intake requires its dedicated endpoint and public Turnstile site key.");
    return; // fail closed; disabled submit buttons remain disabled
  }

  let turnstilePromise;
  function loadTurnstile() {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (turnstilePromise) return turnstilePromise;
    turnstilePromise = new Promise(function (resolve, reject) {
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.onload = function () {
        let checks = 0;
        function check() {
          if (window.turnstile) return resolve(window.turnstile);
          if (++checks > 25) return reject(new Error("Turnstile unavailable"));
          setTimeout(check, 100);
        }
        check();
      };
      script.onerror = function () { reject(new Error("Turnstile loading failed")); };
      document.head.appendChild(script);
    });
    return turnstilePromise;
  }

  function status(form, message, error) {
    const node = form.querySelector("[data-form-result]") ||
                 form.querySelector(".form-status");
    if (!node) return;
    node.textContent = message;
    node.setAttribute("role", "status");
    node.setAttribute("aria-live", "polite");
    node.classList.toggle("is-error", !!error);
    node.classList.toggle("is-success", !error);
  }
  function markForm(form) {
    if (form.dataset.ashtraReady) return;
    const source = form.dataset.ashtraIntake;
    if (!sourceNames.has(source)) return;
    if (!window.turnstile) return;
    const btn = form.querySelector('button[type="submit"]');
    if (!btn) return;
    const mount = document.createElement("div");
    mount.className = "ashtra-turnstile";
    mount.setAttribute("aria-label", "Spam prevention verification");
    btn.parentNode.insertBefore(mount, btn);
    try {
      const widgetId = window.turnstile.render(mount, {
        sitekey: sitekey,
        action: "student_intake",
        "response-field": false,
        "expired-callback": function () {
          status(form, "Verification expired. Please verify again.", true);
        },
        "error-callback": function () {
          status(form, "Verification is unavailable. Please try again.", true);
        }
      });
      form._ashtraWidgetId = widgetId;
      form.dataset.ashtraReady = "true";
      btn.disabled = false;
      status(form, "Complete the verification before sending.", false);
    } catch (error) {
      status(form, "The secure form could not start. Contact us directly.", true);
    }
  }
  function findForms() {
    document.querySelectorAll("form[data-ashtra-intake]").forEach(markForm);
  }
  // Forms in the shared header are injected asynchronously by the original site.
  loadTurnstile().then(function () {
    findForms();
    new MutationObserver(findForms).observe(document.body, {
      childList: true, subtree: true
    });
  }).catch(function () {
    document.querySelectorAll("form[data-ashtra-intake]").forEach(function (form) {
      status(form, "Secure verification unavailable. Contact us directly.", true);
    });
  });

  document.addEventListener("submit", async function (event) {
    const form = event.target.closest && event.target.closest("form[data-ashtra-intake]");
    if (!form) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (form.dataset.ashtraBusy === "true") return;
    if (!form.reportValidity()) return;
    if (form.dataset.ashtraReady !== "true" || !window.turnstile) {
      status(form, "Secure form not ready. Please try again shortly.", true);
      return;
    }
    const token = window.turnstile.getResponse(form._ashtraWidgetId);
    if (!token) {
      status(form, "Please complete the verification first.", true);
      return;
    }
    const fd = new FormData(form);
    const fields = {};
    for (const [name, value] of fd.entries()) {
      if (name !== "cf-turnstile-response" && typeof value === "string") fields[name] = value;
    }
    // One submission UUID per form attempt. Retries reuse the same UUID.
    const payload = JSON.stringify(fields);
    const submissionId = form._attempt === payload ? form.dataset.ashtraSubmissionId : crypto.randomUUID();
    form._attempt = payload;
    // Keep the original programme answers for review alongside the routing fields.
    if (form.id) fields.source = "original-" + form.id;
    form.dataset.ashtraSubmissionId = submissionId;
    form.dataset.ashtraBusy = "true";
    const controls = Array.from(form.elements).filter(el=>!el.disabled);
    controls.forEach(el=>el.disabled=true);
    status(form, "Submitting securely…", false);
    try {
      const response = await fetch(endpoint, {
        method: "POST", credentials:"omit", redirect:"error",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: form.dataset.ashtraIntake,
          fields: fields,
          submission_id: submissionId,
          turnstile_token: token
        }),
        signal: AbortSignal.timeout(20000)
      });
      if (response.status !== 202 || (await response.json()).ok !== true) throw new Error("Request could not be recorded");
      status(form, "Thank you. We received your request and will review it.", false);
      delete form._attempt;
      form.reset();
      delete form.dataset.ashtraSubmissionId;

    } catch (_) {
      status(form, "We could not confirm delivery. Please try again or contact us directly.", true);

    } finally {
      delete form.dataset.ashtraBusy;
      controls.forEach(el=>el.disabled=false);
      window.turnstile.reset(form._ashtraWidgetId);
    }
  }, true);
})();
