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
