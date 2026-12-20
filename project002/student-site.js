/* EdBot: bilingual, local-first navigation and lead guidance for the current site. */
(function(){
  'use strict';
  if(document.getElementById('edbot')) return;
  const pt=document.documentElement.lang.toLowerCase().startsWith('pt');
  const T=pt?{
    title:'EdBot · Guia ASH-TRA', open:'Abrir o guia ASH-TRA', close:'Fechar', intro:'Olá! Posso ajudar você a encontrar informações sobre os cursos de inglês e português brasileiro.', placeholder:'Digite sua dúvida…', send:'Enviar', topics:'Escolha um assunto ou escreva sua pergunta.', course:'Cursos', price:'Valores', apply:'Inscrição', consult:'Primeira conversa', contact:'Contato', faq:'Perguntas frequentes', support:'Ajuda e suporte',
    answers:{course:['A ASH-TRA oferece aulas individuais de inglês e português brasileiro, com opções para diferentes objetivos.','/pt-br/courses/','Ver cursos'],price:['Consulte os valores por hora, pacotes e opções de pagamento.','/pt-br/pricing/','Ver valores'],apply:['Veja os requisitos e as etapas para começar sua inscrição.','/pt-br/admissions/how-to-apply/','Como se inscrever'],consult:['Converse com a equipe sobre seus objetivos e o próximo passo.','/pt-br/consultation/','Marcar primeira conversa'],contact:['Fale com a equipe pelo formulário de contato.','/pt-br/contact/','Ir para contato'],faq:['Encontre respostas sobre aulas, inscrições, pagamentos e suporte.','/pt-br/faq/','Abrir perguntas frequentes'],support:['Acesse ajuda geral ou suporte para alunos.','/pt-br/help/','Abrir ajuda']},fallback:'Ainda não encontrei essa informação. Tente “curso”, “valor”, “inscrição” ou fale com a equipe.',cta:'Fale com a equipe', privacy:'Este guia usa correspondência local no navegador; sua mensagem não é enviada nem armazenada.'
  }:{
    title:'EdBot · ASH-TRA guide', open:'Open the ASH-TRA guide', close:'Close', intro:'Hi! I can help you find information about English and Brazilian Portuguese courses.', placeholder:'Type your question…', send:'Send', topics:'Choose a topic or type your question.', course:'Courses', price:'Prices', apply:'Apply', consult:'First conversation', contact:'Contact', faq:'FAQs', support:'Help and support',
    answers:{course:['ASH-TRA offers individual English and Brazilian Portuguese lessons for a range of goals.','/courses/','Explore courses'],price:['See hourly pricing, lesson packages and payment options.','/pricing/','View prices'],apply:['Review the requirements and steps to begin your application.','/admissions/how-to-apply/','How to apply'],consult:['Talk with the team about your goals and next steps.','/consultation/','Book a first conversation'],contact:['Reach the team through the contact form.','/contact/','Go to contact'],faq:['Find answers about lessons, applications, payments and support.','/faq/','Open FAQs'],support:['Visit general help or student support.','/help/','Open help']},fallback:'I could not find that information yet. Try “course”, “price”, “apply”, or contact the team.',cta:'Contact the team', privacy:'This guide matches topics locally in your browser; your message is not sent or stored.'
  };
  const icon='/assets/icons/circle-help.svg';
  const shell=document.createElement('div'); shell.className='edbot-shell';
  shell.innerHTML=`<button class="edbot-launch" type="button" aria-controls="edbot" aria-expanded="false" aria-label="${T.open}"><img src="${icon}" alt=""></button><section class="edbot-panel" id="edbot" role="dialog" aria-label="${T.title}" aria-modal="false" hidden><header class="edbot-header"><img src="${icon}" alt=""><strong>${T.title}</strong><button class="edbot-close" type="button" aria-label="${T.close}">×</button></header><div class="edbot-content"><p class="edbot-intro"></p><nav class="edbot-topics" aria-label="${T.topics}"></nav><div class="edbot-answer" aria-live="polite"></div><a class="edbot-cta" href="${pt?'/pt-br/contact/':'/contact/'}">${T.cta}</a><form class="edbot-form"><label class="edbot-sr" for="edbot-question">${T.placeholder}</label><input id="edbot-question" name="question" maxlength="300" placeholder="${T.placeholder}" autocomplete="off"><button type="submit">${T.send}</button></form><p class="edbot-privacy">${T.privacy}</p></div></section>`;
  const tools=document.createElement('div');tools.className='ashtra-tools';tools.innerHTML=`<a class="ashtra-tool astra-whatsapp" href="https://wa.me/5543991324028" target="_blank" rel="noopener" aria-label="WhatsApp ASH-TRA"><img src="/assets/icons/whatsapp.svg" alt=""></a><button class="ashtra-tool astra-edbot" type="button" aria-label="${T.open}"><img src="/assets/icons/circle-help.svg" alt=""></button><button class="ashtra-tool astra-top" type="button" aria-label="Back to top"><img src="/assets/icons/arrow-up.svg" alt=""></button>`;document.body.append(tools);shell.classList.add('ashtra-chat');document.body.append(shell);
  const launch=shell.querySelector('.edbot-launch'), panel=shell.querySelector('.edbot-panel'), close=shell.querySelector('.edbot-close'), topics=shell.querySelector('.edbot-topics'), answer=shell.querySelector('.edbot-answer'), form=shell.querySelector('.edbot-form'), input=form.elements.question;
  const toolLauncher=tools.querySelector('.astra-edbot'), menu=document.querySelector('#at-menu'), menuToggle=document.querySelector('.at-toggle');
  let returnToMenu=false;
  launch.hidden=true;
  toolLauncher.setAttribute('aria-controls','edbot');
  toolLauncher.setAttribute('aria-expanded','false');
  toolLauncher.addEventListener('click',()=>{returnToMenu=false;launch.click()});
  tools.querySelector('.astra-top').addEventListener('click',()=>scrollTo({top:0,behavior:'smooth'}));
  if(menu && !menu.querySelector('.at-mobile-guide')){
    const guide=document.createElement('button');
    guide.className='at-mobile-guide';
    guide.type='button';
    guide.textContent=pt?'Abrir o guia ASH-TRA':'Open the ASH-TRA guide';
    guide.addEventListener('click',()=>{
      if(menuToggle && !menu.hidden){menuToggle.click();returnToMenu=true;}
      launch.click();
    });
    menu.insertBefore(guide,menu.querySelector('.at-mobile-whatsapp')||menu.querySelector('.at-mobile-contact')||null);
  }
  shell.querySelector('.edbot-intro').textContent=T.intro;
  const entries=[['course',T.course],['price',T.price],['apply',T.apply],['consult',T.consult],['faq',T.faq],['support',T.support]];
  function show(key){const item=T.answers[key]; if(!item){answer.textContent=T.fallback;return} answer.replaceChildren();const p=document.createElement('p');p.textContent=item[0];const a=document.createElement('a');a.href=item[1];a.textContent=item[2];answer.append(p,a)}
  function match(q){q=q.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();const groups={course:['course','class','lesson','english','portuguese','portugues','aula','curso','ingles','brasileiro'],price:['price','cost','fee','payment','preco','valor','custo','pagamento','pacote'],apply:['apply','application','admission','enrol','inscri','matric','requisito'],consult:['consult','conversation','talk','conversa','orienta'],contact:['contact','email','speak to','contato','falar','equipe'],faq:['faq','frequent','question','duvida','pergunta'],support:['help','support','student','ajuda','suporte','aluno']};for(const [key,words] of Object.entries(groups))if(words.some(w=>q.includes(w)))return key;return null}
  for(const [key,label] of entries){const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',()=>show(key));topics.append(b)}
  function setOpen(value){panel.hidden=!value;launch.setAttribute('aria-expanded',String(value));toolLauncher.setAttribute('aria-expanded',String(value));if(value)input.focus();else if(returnToMenu && menuToggle){returnToMenu=false;menuToggle.click();menu.querySelector('.at-mobile-guide')?.focus()}else toolLauncher.focus()}
  launch.addEventListener('click',()=>setOpen(panel.hidden));close.addEventListener('click',event=>{event.stopPropagation();setOpen(false)});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)setOpen(false)});
  form.addEventListener('submit',e=>{e.preventDefault();const q=input.value.trim();if(!q)return;const key=match(q);show(key);if(!key){const a=document.createElement('a');a.href=pt?'/pt-br/contact/':'/contact/';a.textContent=T.cta;answer.append(' ',a)}input.value=''});
})();
