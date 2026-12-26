export const hour=3600000, zone='America/Sao_Paulo';
export const week=[null,[7,18],[7,18],[7,13],[7,18],[7,18],null];
const sp=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'});
export function local(ms){
  const f=Object.fromEntries(sp.formatToParts(ms).map(x=>[x.type,x.value]));
  return {date:f.year+'-'+f.month+'-'+f.day,hour:+f.hour};
}
export function windowOK(t,ms,now) {
  if(!t?.active||!Number.isSafeInteger(ms)||ms%hour||ms<=now||ms>now+60*24*hour) return false;
  const {date,hour:h}=local(ms);
  const hours=t.week[new Date(date+'T12:00:00Z').getUTCDay()];
  return !!hours && hours[0]<=h && h+1<=hours[1] && !t.blocks.some(([a,b])=>ms<b && ms+hour>a);
}
export function slots(t,now,occupied,from=now,days=14) {
  const start=Math.max(now,from), list=[];
  if(!Number.isFinite(start)||start>now+60*24*hour||!Number.isInteger(days)||days<1||days>60) return [];
  for(let i=Math.ceil(start/hour)*hour;i<start+days*24*hour;i+=hour)
    if(windowOK(t,i,now)&&!occupied.has(i)) list.push(i);
  return list;
}
export function quote(rate,count){
  if(!Number.isSafeInteger(rate)||rate<101||rate>1000000||![1,5,10,15,20].includes(count)) throw Error('Invalid quote');
  const unit=rate-(count>=10?100:0);
  return {currency:'usd',count,unit,total:unit*count};
}
