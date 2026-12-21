// English page tools. Keep preferences local until the visitor chooses an enquiry.
(()=>{
  const br=document.documentElement.lang==='pt-BR';
  const num=Number(document.documentElement.dataset.brief);
  const picker=document.querySelector('[data-review-category]');
  if(picker){
    picker.hidden=false;
    const items=[...document.querySelectorAll('.chapter')];
    picker.querySelector('select').onchange=e=>{
      items.forEach((item,i)=>item.hidden=Boolean(e.target.value && e.target.value!==String(i+1)));
    };
  }
  const lab=document.querySelector('[data-task="date"]');
  if(!lab)return;
  const field=lab.querySelector('input[type=date]'),hour=lab.querySelector('select');
  const pad=v=>String(v).padStart(2,'0');
  const today=new Date(Date.now()-3*3600000);
  const todayISO=today.toISOString().slice(0,10);
  field.min=todayISO;
  if(num!==128)return;
  const calendar=document.querySelector('#calendar');
  calendar.hidden=false;
  const grid=calendar.querySelector('.month-days');
  const mode=calendar.querySelector('.calendar-view');
  const previous=calendar.querySelector('.previous');
  const month=new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),1));
  const format=(date,options)=>date.toLocaleDateString(br?'pt-BR':'en-GB',{...options,timeZone:'UTC'});
  function draw(){
    const m=month.getUTCMonth(),y=month.getUTCFullYear();
    previous.disabled=m===today.getUTCMonth()&&y===today.getUTCFullYear();
    calendar.querySelector('h3').textContent=format(month,{year:'numeric',month:'long'});
    const list=mode.getAttribute('aria-pressed')==='true';
    grid.classList.toggle('listing',list);
    grid.replaceChildren();
    if(!list){
      for(const day of br?['Seg','Ter','Qua','Qui','Sex','Sáb','Dom']:['Mo','Tu','We','Th','Fr','Sa','Su']){
        const label=document.createElement('strong');
        label.textContent=day;
        grid.append(label);
      }
      for(let i=0;i<(month.getUTCDay()+6)%7;i++)grid.append(document.createElement('span'));
    }
    const last=new Date(Date.UTC(y,m+1,0)).getUTCDate();
    for(let day=1;day<=last;day++){
      const date=new Date(Date.UTC(y,m,day)),iso=y+'-'+pad(m+1)+'-'+pad(day);
      const exclude=iso<todayISO||[0,6].includes(date.getUTCDay());
      if(list&&exclude)continue;
      const btn=document.createElement('button');
      btn.type='button';
      const label=format(date,{dateStyle:'full'});
      btn.textContent=list?label:day;
      btn.setAttribute('aria-label',label);
      btn.setAttribute('aria-pressed',String(field.value===iso));
      btn.disabled=exclude;
      btn.onclick=()=>{
        field.value=iso;
        field.dispatchEvent(new Event('input',{bubbles:true}));
        hour.focus();
      };
      grid.append(btn);
    }
    if(list&&!grid.children.length)grid.textContent=br?'Não há mais dias úteis neste mês.':'There are no remaining weekdays this month.';
  }
  previous.onclick=()=>{month.setUTCMonth(month.getUTCMonth()-1);draw()};
  calendar.querySelector('.next').onclick=()=>{month.setUTCMonth(month.getUTCMonth()+1);draw()};
  mode.onclick=()=>{mode.setAttribute('aria-pressed',String(mode.getAttribute('aria-pressed')!=='true'));draw()};
  field.addEventListener('input',()=>{
    if(field.value&&field.value>=todayISO){
      const d=new Date(field.value+'T12:00Z');
      month.setUTCFullYear(d.getUTCFullYear(),d.getUTCMonth(),1);
    }
    draw();
  });
  draw();
})();

// Keep the selected lesson and programme when switching reading language.
(() => {
  const br = document.documentElement.lang === 'pt-BR';
  const text = (en, pt) => br ? pt : en;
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
})();
