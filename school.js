'use strict';
const pt = document.documentElement.lang === 'pt-BR';
const t = (a,b) => pt ? b : a;
const picker = document.querySelector('#language');
const calc = document.querySelector('#calculator');
const query = new URLSearchParams(location.search);
if (calc) {
  const box = calc.querySelector('input'), output = calc.querySelector('output');
  const money = n => 'US$' + n.toLocaleString(pt ? 'pt-BR':'en-US');
  const quote = calc.querySelector('a'), base = quote.href;
  const focus = calc.querySelector('select');
  if (focus && [...focus.options].some(o=>o.value===query.get('service'))) focus.value=query.get('service');
  function total() {
    const valid = box.validity.valid;
    quote.href = base;
    picker.href = picker.pathname;
    if (focus && focus.value) {
      quote.href += '&service=' + encodeURIComponent(focus.value);
      picker.href += '?service=' + encodeURIComponent(focus.value);
    }
    if (!valid) {
      output.textContent = t('Choose a whole number within the range.', 'Escolha um número inteiro dentro do intervalo.');
      return;
    }
    const hours = box.valueAsNumber * Number(calc.dataset.week);
    const tuition = hours * Number(calc.dataset.rate);
    const fee = Number(calc.dataset.fee);
    output.textContent = hours + ' h · ' + money(tuition) + t(' tuition',' em aulas') +
      (fee ? '\n' + t('With document fee: ', 'Com taxa de documentação: ') + money(tuition+fee) : '');
    quote.href += '&units=' + box.value;
    picker.href += (focus && focus.value ? '&':'?') + 'units=' + box.value;
  }
  if (/^[0-9]{1,3}$/.test(query.get('units'))) box.value=query.get('units');
  box.addEventListener('input',total);
  if(focus) focus.addEventListener('change',total);
  total();
}
const timer=document.querySelector('.timer');
if (timer) {
  timer.hidden=false;
  const display=timer.querySelector('output'), length=timer.querySelector('select');
  const start=timer.querySelector('#start'), announcement=timer.querySelector('[role=status]');
  let remaining, until, interval;
  function tick() {
    if (interval) remaining=Math.max(0,Math.ceil((until-performance.now())/1000));
    display.textContent=String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0');
    if (!remaining) {stop();announcement.textContent=t('Time is up.','Tempo esgotado.');}
  }
  function stop() {
    clearInterval(interval);
    interval=null;
    start.textContent=remaining===0?t('Restart','Reiniciar'):t('Start','Iniciar');
  }
  function reset() { announcement.textContent='';remaining=Number(length.value);stop();tick(); }
  start.onclick=()=>{
    if (interval) {tick();stop();return;}
    if (!remaining) reset();
    until=performance.now()+remaining*1000;
    interval=setInterval(tick,200);
    start.textContent=t('Pause','Pausar');
  };
  timer.querySelector('#reset').onclick=length.onchange=reset;
  reset();
}


const form=null;
const context=document.getElementById('request-context');
if (context) {
  const english=document.documentElement.dataset.school==='english';
  const units=query.get('units');
  const service=query.get('service');
  const allowed=['ielts-speaking','ielts-writing','academic-writing','university-applications','interview-preparation','advanced-communication'];
  const hints=[];
  if(english && allowed.includes(service)) hints.push(service.replaceAll('-',' ').replace('ielts','IELTS'));
  if(query.get('intent')==='quote' && /^[0-9]{1,3}$/.test(units) &&
     (english ? units>=1 && units<=100 : units>=12 && units<=50))
    hints.push(units+(english?t(' hours',' horas'):t(' weeks',' semanas')));
  if(hints.length){
    context.hidden=false;
    context.textContent=t('Mention in your email · ','Inclua no e-mail · ')+hints.join(' · ');
  }
  if(picker) picker.href=picker.pathname+location.search;
}
// Filter the original wording in this page only. Without JavaScript every entry is readable.
const filters = document.querySelector('#review-filters');
if (filters) {
  const input = filters.querySelector('input'), language = filters.querySelector('#review-language');
  const topic = filters.querySelector('#review-topic');
  const output = filters.querySelector('output'), more = document.querySelector('#more-reviews');
  const fold = value => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[‘’]/g,"'");
  const rows = Array.from(document.querySelectorAll('#review-list figure'), node => ({
    node, lang:node.querySelector('blockquote').lang, topics:node.dataset.topics.split(' '),
    words:fold(node.querySelector('bdi').textContent+' '+node.querySelector('blockquote').textContent)
  }));
  const step = 12;
  let limit = step;
  function show(extend=false) {
    const terms = fold(input.value).trim().split(/\s+/);
    const previous = limit;
    limit = extend ? previous+step : step;
    let count=0, firstNew;
    for (const {node,lang,words,topics} of rows) {
      const match = (!language.value || language.value===lang) && (!topic.value || topics.includes(topic.value)) && terms.every(term=>words.includes(term));
      node.hidden = !match || count>=limit;
      if (match && extend && count===previous) firstNew=node;
      if (match) count++;
    }
    more.hidden = count<=limit;
    const label = count===1 ? t('review','avaliação') : t('reviews','avaliações');
    const total = count>limit ? limit+t(' of ',' de ')+count : count;
    output.textContent = count ? total+' '+label : t('No matching reviews.','Nenhuma avaliação encontrada.');
    if (firstNew) {
      firstNew.focus({preventScroll:true});
      firstNew.scrollIntoView({block:'start'});
    }
  }
  input.addEventListener('input',()=>show());
  language.addEventListener('change',()=>show());
  topic.addEventListener('change',()=>show());
  filters.querySelector('button').addEventListener('click',()=>{
    input.value=language.value=topic.value='';
    show();
    input.focus();
  });
  more.addEventListener('click',()=>show(true));
  show();
  filters.hidden=false;
}

// Make a week link work even when its term is collapsed.
function revealSection() {
  const anchor=location.hash.slice(1);
  if (!anchor) return;
  const target=document.getElementById(anchor);
  if(!target) return;
  if (picker && !calc && !form && /^([a-z0-9-]+)$/.test(anchor)) picker.hash=anchor;
  const panel=target.closest('details');
  if(panel) {panel.open=true;target.scrollIntoView();}
}
window.addEventListener('hashchange',revealSection);
revealSection();

const toolsPanel=document.querySelector('#atlas-tools');
if(toolsPanel){
  toolsPanel.hidden=false;
  const [search,school,topic]=toolsPanel.querySelectorAll('input,select');
  const items=[...document.querySelectorAll('#atlas-list a')];
  const normal=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  function filterAtlas(){
    const term=normal(search.value.trim());
    let count=0;
    for(const item of items){
      item.hidden=!!((school.value && school.value!==item.dataset.schoolId)||(topic.value && topic.value!==item.dataset.topic)||!normal(item.textContent).includes(term));
      if(!item.hidden)count++;
    }
    toolsPanel.querySelector('output').textContent=count ? count+t(' pages',' páginas') : t('No matches. Try another word or clear the filters.', 'Nenhum resultado. Tente outra palavra ou limpe os filtros.');
    const url=new URL(location.href);
    for(const [key,field] of Object.entries({q:search,school,topic}))field.value?url.searchParams.set(key,field.value):url.searchParams.delete(key);
    history.replaceState(null,'',url);
  }
  search.value=query.get('q')||'';
  school.value=query.get('school')||'';
  topic.value=query.get('topic')||'';
  toolsPanel.addEventListener('input',filterAtlas);
  toolsPanel.querySelector('button').onclick=()=>{search.value=school.value=topic.value='';filterAtlas();search.focus()};
  filterAtlas();
}
const panel=document.querySelector('.edition-menu');
if(panel){
  const toggle=panel.querySelector('summary');
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel.open){panel.open=false;toggle.focus()}});
  panel.addEventListener('focusout',e=>{if(e.relatedTarget&&!panel.contains(e.relatedTarget))panel.open=false});
}
if(panel)panel.addEventListener('keydown',e=>{
  if(!panel.open||e.key!=='Tab')return;
  const first=panel.querySelector('summary'),last=panel.querySelector('nav a:last-child');
  if(e.shiftKey && e.target===first){e.preventDefault();last.focus()}
  else if(!e.shiftKey && e.target===last){e.preventDefault();first.focus()}
});

const readingProgress=document.querySelector('#reading-progress');
if(readingProgress){
  const article=document.querySelector('main .copy');
  if(article){
    let pending=false;
    function measure(){
      pending=false;
      const rect=article.getBoundingClientRect();
      const distance=rect.height-innerHeight;
      readingProgress.hidden=distance<=0 || rect.top>0 || rect.bottom<0;
      if(!readingProgress.hidden)readingProgress.value=Math.min(100,Math.max(0,-100*rect.top/distance));
    }
    function schedule(){
      if(!pending){pending=true;requestAnimationFrame(measure)}
    }
    window.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('resize',schedule);
    measure();
  }
}

(() => {
  const all=(q,root=document)=>Array.from(root.querySelectorAll(q));
  const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  for(const item of all('.rail details')){
    document.addEventListener('keydown',event=>{
      if(item.open&&event.key==='Escape'){item.open=false;item.querySelector('summary').focus()}
    });
    document.addEventListener('click',event=>{if(!item.contains(event.target))item.open=false});
    item.addEventListener('focusout',event=>{if(event.relatedTarget&&!item.contains(event.relatedTarget))item.open=false});
  }
  for(const section of all('.finder')){
    const controls=section.querySelector('.filters'),input=controls.querySelector('input'),list=section.querySelector('.results');
    const filters=all('select',controls),more=section.querySelector('.more'),result=controls.querySelector('output');
    const entries=all('a',list).map(node=>({node,title:norm(node.querySelector('strong').textContent),text:norm(node.textContent)}));
    let limit=12;
    function update(){
      const terms=norm(input.value.trim()).split(/\s+/);
      const matches=[];
      for(const row of entries){
        row.node.hidden=true;
        if(!filters.every(el=>!el.value||row.node.dataset[el.dataset.filter]===el.value)||!terms.every(x=>row.text.includes(x)))continue;
        row.score=terms.reduce((sum,x)=>sum+Number(row.title.includes(x)),0);
        matches.push(row);
      }
      matches.sort((a,b)=>b.score-a.score);
      for(const {node} of matches.slice(0,limit)){node.hidden=false;list.append(node)}
      more.hidden=matches.length<=limit;
      result.textContent=matches.length?Math.min(limit,matches.length)+' / '+matches.length+t(' results',' resultados'):t('No matches. Try a shorter word or clear the filters.','Sem resultados. Tente outra palavra ou limpe os filtros.');
    }
    controls.hidden=false;
    input.value=query.get('q')||'';
    controls.addEventListener('input',()=>{limit=12;update()});
    controls.querySelector('.clear').onclick=()=>{input.value='';filters.forEach(el=>el.value='');limit=12;update();input.focus()};
    more.onclick=()=>{const start=limit;limit+=12;update();all('a:not([hidden])',list)[start]?.focus()};
    update();
  }
  const faq=document.getElementById('questions-filter');
  if(faq){
    const region=document.getElementById('faq-main');
    region.before(faq.parentElement.parentElement);
    const topic=document.querySelector('#questions-topic');
    const subjects=['study','study','study','fees','records','study','study','fees','fees','records'];
    topic.onchange=faq.oninput=()=>{
      const questions=all('details',region);
      questions.forEach((q,index)=>q.hidden=!!(topic.value&&subjects[index]!==topic.value)||!norm(q.textContent).includes(norm(faq.value)));
      faq.closest('.filters').querySelector('output').textContent=questions.filter(q=>!q.hidden).length+' / '+questions.length;
    };
  }
  for(const lab of all('[data-task]')){
    const out=lab.querySelector('output'),input=lab.querySelector('input'),button=lab.querySelector('button');
    switch(lab.dataset.task){
      case 'price':
        input.oninput=()=>out.textContent=input.validity.valid&&input.value?'US$'+(input.valueAsNumber*25).toLocaleString(document.documentElement.lang):t('Enter 1–750 whole hours.','Informe de 1 a 750 horas inteiras.');
        input.oninput();break;
      case 'checklist':
        lab.oninput=()=>{
          const n=all('input:checked',lab).length;
          lab.querySelector('progress').value=n;out.textContent=n+' / 4';
        };break;
      case 'quiz':{
        const fields=all('fieldset',lab);
        lab.onchange=()=>{fields.forEach(f=>f.querySelector('p').hidden=true);out.textContent='';lab.querySelector('.advice').hidden=true};
        button.onclick=()=>{
          const missing=fields.find(f=>!f.querySelector(':checked'));
          if(missing){out.textContent=t('Answer each question first.','Responda a todas as perguntas.');missing.querySelector('input').focus();return}
          let score=0;
          fields.forEach(f=>{score+=Number(f.querySelector(':checked').value===f.dataset.answer);f.querySelector('p').hidden=false});
          out.textContent=score+' / '+fields.length+' · '+(score<3?t('Review the explanations above and practise grammar.','Reveja as explicações e pratique gramática.'):t('Try a longer academic task.','Experimente uma tarefa acadêmica mais longa.'));
          lab.querySelector('.advice').hidden=false;
        };break;
      }
      case 'audio':
        button.onclick=()=>{
          const unavailable=()=>out.textContent=t('Playback unavailable. Open the transcript.','Áudio indisponível. Abra a transcrição.');
          if(!window.speechSynthesis)return unavailable();
          speechSynthesis.cancel();
          const voice=new SpeechSynthesisUtterance(lab.querySelector('details p[lang]').textContent);
          voice.lang=lab.querySelector('details p[lang]').lang==='pt-BR'?'pt-BR':'en-IE';voice.rate=.88;voice.onerror=unavailable;voice.onstart=()=>out.textContent='';
          speechSynthesis.speak(voice);
        };break;
      case 'date':{
        const time=lab.querySelector('select');
        lab.oninput=()=>{
          const date=new Date(input.value+'T'+time.value+':00-03:00');
          const ok=Number.isFinite(+date)&&date>new Date()&&![0,6].includes(date.getUTCDay());
          out.textContent=ok?t('Your local time · ','Seu horário local · ')+new Intl.DateTimeFormat(document.documentElement.lang,{dateStyle:'full',timeStyle:'short'}).format(date)+t(' · Subject to confirmation',' · Sujeito à confirmação'):t('Choose a future weekday.','Escolha um dia útil futuro.');
          all('.planner').forEach(a=>{
            const u=new URL(a.href);
            for(const [key,value] of [['day',input.value],['hour',time.value]])ok?u.searchParams.set(key,value):u.searchParams.delete(key);
            a.href=u.href;
          });
        };break;
      }
      case 'language':{
        function display(){
          const saved=localStorage.getItem('ashtra-language');
          out.textContent=saved==='en'||saved==='pt-BR'?t('Saved language · ','Idioma salvo · ')+saved:t('No saved preference.','Nenhuma preferência salva.');
          for(const a of all('a',lab))a.removeAttribute('aria-current');
          const chosen=all('a',lab)[saved==='pt-BR'?1:0];
          if(saved)chosen.setAttribute('aria-current','true');
        }
        const failed=()=>out.textContent=t('Storage is unavailable in this browser.','Armazenamento indisponível neste navegador.');
        try{display()}catch{failed()}
        for(const b of all('button',lab))b.onclick=()=>{
          try{if(b.dataset.save)localStorage.setItem('ashtra-language',b.dataset.save);else localStorage.removeItem('ashtra-language');display()}catch{failed()}
        };
      }
    }
  }
})();
(() => {
  const bank=document.querySelector('.practice');
  if(!bank)return;
  const entries=[...bank.querySelectorAll('article')];
  const filters=bank.querySelector('.filters'),search=filters.querySelector('input');
  const selects=[...filters.querySelectorAll('select')];
  const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  function update(){
    const term=norm(search.value.trim());
    let attempted=0,correct=0,total=0;
    for(const item of entries){
      item.hidden=!(selects.every(s=>!s.value||item.dataset[s.dataset.key]===s.value)&&norm(item.querySelector('h3').textContent).includes(term));
      if(item.hidden)continue;
      total++;
      const choice=item.querySelector('input:checked');
      if(choice){
        attempted++;
        const ok=choice.value===item.dataset.correct;
        if(ok)correct++;
        item.querySelector('p[role=status]').textContent=ok?t('Correct','Resposta correta'):t('Review the explanation','Confira a explicação');
        item.querySelector('.solution').hidden=false;
      }
    }
    bank.querySelector(':scope > output').textContent=total?attempted+' / '+total+t(' attempted · ',' respondidas · ')+correct+t(' correct',' certas'):t('No exercises match. Clear one of the filters.','Nenhuma atividade encontrada. Retire um filtro.');
  }
  filters.hidden=false;
  filters.querySelector('button').onclick=()=>{search.value='';selects.forEach(s=>s.value='');update();search.focus()};
  bank.oninput=update;
  update();
})();
