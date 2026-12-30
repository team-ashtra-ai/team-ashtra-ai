// Summaries use the current authenticated response. Keep unknown totals distinct from zero.
export function filterTeachers(teachers,school,state,query) {
  const normal=value=>String(value).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[-_]+/g,' ');
  const term=normal(query).trim();
  return teachers.filter(t=>(!school || t.school===school) &&
    (!state || (state==='missing'?!t.weekly?.length:state===(t.active?'active':'inactive'))) &&
    normal([t.display_name,t.slug,...(t.programmes||[])].join(' ')).includes(term));
}
const count=n=>Number.isSafeInteger(n)&&n>=0?n:null;
export function schoolSummary(data) {
  const items=Array.isArray(data.lessons)?data.lessons:[];
  return {
    contacts:count(data.leads),unlinked:count(data.unassigned),
    offers:count(data.liveEnabled),pending:count(data.openSessions),
    review:Array.isArray(data.calendarReview)?data.calendarReview.length:null,
    classrooms:items.filter(l=>l.open && l.status==='confirmed' && !l.paymentReview).length,
    payments:(data.packages||[]).filter(p=>p.paymentReview && !(p.test && p.testRefundClosed)).length
  };
}

export function notifications(data) {
  const teaching=data.role==='staff';
  const lessons=data.lessons.filter(l=>l.status==='confirmed' && (teaching?l.teaching:l.own));
  const items=[];
  const add=(name,section,n)=>{if(n>0)items.push({name,section,n});};
  add('open','lessons',lessons.filter(l=>l.open&&!l.paymentReview).length);
  if(teaching) {
    add('reports','lessons',lessons.filter(l=>Date.parse(l.end)<=Date.parse(data.now)&&!l.outcome&&!l.reported).length);
    add('submissions','lessons',lessons.filter(l=>l.answer&&l.published&&!l.answerReview?.reviewedAt).length);
  } else if(data.role==='learner') {
    add('payment','packages',schoolSummary(data).payments);
    add('homework','lessons',lessons.filter(l=>l.published&&l.homework&&!l.answer).length);
    add('feedback','progress',lessons.filter(l=>l.published&&l.feedback).length);
  }
  return items;
}
