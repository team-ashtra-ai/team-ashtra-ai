// Project instants into local civil dates once. Calendar arithmetic then uses
// UTC date components, so DST cannot skip a day or duplicate a week.
const civilFormatter=zone=>new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:zone});
export function dayKey(value,zone,formatter=civilFormatter(zone)) {
  const parts=formatter.formatToParts(new Date(value));
  const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));
  return [p.year,p.month,p.day].join('-');
}
const iso=d=>d.toISOString().slice(0,10);
export function period(key,mode,offset=0) {
  const d=new Date(key+'T00:00:00Z');
  const month=mode==='month';
  if(month) d.setUTCMonth(d.getUTCMonth()+offset,1);
  else d.setUTCDate(d.getUTCDate()+7*offset);
  const anchor=iso(d);
  d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);
  const days=[];
  do {
    days.push(iso(d));
    d.setUTCDate(d.getUTCDate()+1);
  } while(d.getUTCDay()!==1 || (month && iso(d).slice(0,7)===anchor.slice(0,7)));
  return {anchor,days};
}
export function balances(packages,now) {
  const totals={available:0,test:0,held:0};
  for(const p of packages) {
    if(!Number.isSafeInteger(p.balance)||p.balance<=0||typeof p.test!=='boolean') continue;
    if(p.paymentReview) totals.held+=p.balance;
    else if(p.test) totals.test+=p.balance;
    else if(!p.expiresAt || Date.parse(p.expiresAt)>Date.parse(now)) totals.available+=p.balance;
  }
  return totals;
}
export function conflicts(lessons,start,teacher,student,learner) {
  const from=Date.parse(start);
  return !Number.isFinite(from)||lessons.some(l=>l.status==='confirmed' &&
    (learner || l.teacherId===teacher || (student && l.student===student)) &&
    Date.parse(l.start)<from+3600000 && (Date.parse(l.end)||Date.parse(l.start)+3600000)>from);
}
export function priceOptions(prices) {
  return (Array.isArray(prices)?prices:[]).filter(p=>[1,5,10,15,20].includes(p?.quantity) &&
    Number.isSafeInteger(p.total)&&p.total>0).sort((a,b)=>a.quantity-b.quantity);
}

// Both timetable and booking use these controls. Changing filters never submits a booking.
export function planner({rows,zone,locale,t,now,mode='agenda',initial,render,node,add,field,row}) {
  const today=dayKey(now||Date.now(),zone);
  let anchor=initial?dayKey(initial,zone):today, selected='';
  const formatter=civilFormatter(zone);
  const entries=rows.map(item=>({item,key:dayKey(item.start,zone,formatter)}))
    .sort((a,b)=>Date.parse(a.item.start)-Date.parse(b.item.start));
  const box=node('section',null,'sp-planner sd-stack');
  const controls=row(),toolbar=row(),grid=node('div',null,'sp-days'),list=node('div',null,'sd-stack');
  const heading=node('strong'),status=node('p',null,'sp-count');
  status.setAttribute('role','status');
  const format=(key,options)=>new Intl.DateTimeFormat(locale,{...options,timeZone:'UTC'}).format(new Date(key+'T00:00Z'));
  const full=key=>format(key,{dateStyle:'full'});
  function button(label,fn) {
    const b=node('button',label,'sd-secondary');
    b.type='button'; b.onclick=fn;
    return b;
  }
  const filters=[];
  for(const [key,label] of [['school',t('School','Escola')],['teacher',t('Teacher','Docente')]]) {
    const options=new Map(rows.filter(x=>x[key]).map(x=>[x[key],key==='teacher'?x.teacherName:
      x.school==='english'?t('English','Inglês'):t('Portuguese','Português')]));
    if(!options.size) continue;
    const wrapper=field(label,key,[['',t('All','Todos')],...options],'',false);
    const select=wrapper.querySelector('select');
    select.onchange=()=>{selected='';paint();};
    filters.push([key,select]);controls.append(wrapper);
  }
  const modes=[['month',t('Month','Mês')],['week',t('Week','Semana')],['agenda',t('Agenda','Agenda')]];
  const switches=modes.map(([id,label])=>button(label,()=>{mode=id;selected='';paint();}));
  const shift=n=>{anchor=period(anchor,mode,n).anchor;selected='';paint();};
  toolbar.append(button(t('Previous','Anterior'),()=>shift(-1)),button(t('Today','Hoje'),()=>{
    anchor=today;selected=today;paint();
  }),button(t('Next','Próximo'),()=>shift(1)),heading);
  const clear=button(t('Show all dates','Mostrar todas as datas'),()=>{selected='';paint();switches.find(b=>b.getAttribute?.('aria-pressed')==='true')?.focus();});
  function paint() {
    const items=entries.filter(({item})=>filters.every(([key,s])=>!s.value||item[key]===s.value));
    const {days}=period(anchor,mode);
    const agenda=mode==='agenda';
    switches.forEach((b,i)=>b.setAttribute('aria-pressed',String(mode===modes[i][0])));
    toolbar.hidden=grid.hidden=agenda;
    clear.hidden=!selected;
    grid.replaceChildren();
    if(!agenda) {
      heading.textContent=mode==='month'?format(anchor,{month:'long',year:'numeric'}):
        format(days[0],{dateStyle:'medium'})+' – '+format(days[6],{dateStyle:'medium'});
      for(const key of days.slice(0,7)) grid.append(node('span',format(key,{weekday:'narrow'})));
      for(const key of days) {
        const count=items.filter(x=>x.key===key).length;
        const b=button(String(Number(key.slice(-2))),()=>{
          selected=selected===key?'':key;paint();grid.children[7+days.indexOf(key)].focus();
        });
        b.setAttribute('aria-label',full(key)+' · '+count);
        b.setAttribute('aria-pressed',String(key===selected));
        if(key===today)b.setAttribute('aria-current','date');
        if(count)b.dataset.events='yes';
        if(mode==='month'&&key.slice(0,7)!==anchor.slice(0,7))b.dataset.outside='yes';
        grid.append(b);
      }
    }
    const visible=items.filter(x=>selected?x.key===selected:agenda||days.includes(x.key));
    status.textContent=(selected?full(selected)+' · ':'')+(visible.length?
      t('Matching times','Horários encontrados')+' · '+visible.length:t('No matches. Change the date or filters.','Nenhum resultado. Altere a data ou os filtros.'));
    list.replaceChildren();
    let last,index=0;
    function more() {
      const batch=visible.slice(index,index+32);
      const start=list.childElementCount;
      for(const {item,key} of batch) {
        if(last!==key)list.append(node('strong',full(key),'sp-date'));
        last=key;
        list.append(render(item));
      }
      index+=batch.length;
      if(index<visible.length) {
        const load=button(t('More times','Mais horários'),()=>{load.remove();more();});
        list.append(load);
      }
      if(start) {
        const first=list.children[start];
        first.tabIndex=-1;first.focus();
      }
    }
    more();
  }
  add(box,controls,row(...switches),toolbar,grid,row(status,clear),list);
  paint();
  return box;
}
