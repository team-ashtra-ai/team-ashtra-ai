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
    const syncQuery=()=>{
      for(const link of all('.read-language')){
        const url=new URL(link.href);
        const q=input.value.trim();
        if(q)url.searchParams.set('q',q);else url.searchParams.delete('q');
        link.href=url.href;
      }
    };
    controls.addEventListener('input',()=>{limit=12;update();syncQuery()});
    controls.querySelector('.clear').onclick=()=>{input.value='';filters.forEach(el=>el.value='');limit=12;update();syncQuery();input.focus()};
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
        {
          const rateNodes=all('[data-hourly-rate]');
          let hourlyRate=null;
          const render=()=>{
            if(hourlyRate===null)return;
            out.textContent=input.validity.valid&&input.value
              ?'US$'+(input.valueAsNumber*hourlyRate).toLocaleString(document.documentElement.lang)
              :t('Enter 1–750 whole hours.','Informe de 1 a 750 horas inteiras.');
          };
          input.oninput=render;
          fetch(lab.dataset.rateSource,{credentials:'same-origin'})
            .then(response=>{if(!response.ok)throw new Error('Rate unavailable');return response.json()})
            .then(data=>{
              if(data.currency!=='USD'||data.lessonMinutes!==60||!Number.isFinite(data.hourlyRate)||data.hourlyRate<=0)throw new Error('Invalid public rate');
              hourlyRate=data.hourlyRate;
              rateNodes.forEach(node=>node.textContent='US$'+hourlyRate.toLocaleString(document.documentElement.lang));
              render();
            })
            .catch(()=>{
              rateNodes.forEach(node=>node.textContent=t('Ask us for the current rate','Consulte a tarifa horária'));
              out.textContent=t('The calculator could not load the current rate. Please contact the school.','Não foi possível carregar a tarifa atual. Entre em contato com a escola.');
            });
        }
        break;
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
        const time=lab.querySelector('select:not(#booking-school):not(#booking-focus)');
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
