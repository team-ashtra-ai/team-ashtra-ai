import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {hour,week,windowOK,slots,quote} from './schedule.mjs';
const secret=()=>randomBytes(32).toString('base64url');
const digest=s=>createHash('sha256').update(String(s)).digest('hex');
const isText=(s,n=4000)=>typeof s==='string'&&s.trim()&&s.length<=n;
function check(ok,message='Unavailable'){if(!ok) throw Error(message)}
const match=(r,t,s)=>r.teacher===t&&r.student===s;
const courses={
  english:['ielts','ielts-writing','ielts-speaking','academic-writing','university-applications','interview-preparation','advanced-communication'],
  portuguese:['everyday','professional','celpe','study']
};
export const catalogue=courses;
export function pilotTeachers(){
  return [{id:'ashlyn',name:'Ashlyn',school:'english',rate:2500,active:true},
   ...Object.keys(courses).flatMap(s=>[1,2,3].map(n=>({id:s+n,name:'Teacher '+n,school:s,active:false,rate:null,fixture:true})))]
   .map(t=>({...t,week,blocks:[],programmes:courses[t.school]}));
}
// Only the trusted adapter supplies the actor from a verified identity.
// This domain has no password, HTTP, mail or payment keys.
export function school(store,clock=Date.now){
 const run=fn=>store.run(tx=>{
   const now=clock();
   const {put,get,list}=tx;
   const queue=(id,type,ref,due=now)=>{
     if(!get('jobs',id)) put('jobs',{id,type,ref,due,attempts:0,state:'ready'});
   };
   const audit=(action,ref,actor)=>put('audit',{id:randomUUID(),action,ref,actor,at:now});
   const teacher=id=>{
     const t=get('teachers',id);
     check(t?.active&&t.rate,'Teacher unavailable');
     return t;
   };
   const student=id=>{
     const s=get('students',id);
     check(s,'Student unavailable');return s;
   };
   const balance=(tid,sid)=>list('ledger').filter(x=>match(x,tid,sid)).reduce((n,x)=>n+x.delta,0);
   const eligible=(tid,sid)=>list('lessons').some(l=>match(l,tid,sid)&&
     ['confirmed','completed','absent'].includes(l.state)&&l.start+hour<=now&&get('orders',l.id)?.state==='paid');
   const ledger=(id,tid,sid,delta)=>{check(!get('ledger',id),'Existing adjustment');put('ledger',{id,teacher:tid,student:sid,delta,at:now})};
   const invalidate=l=>{
     for(const j of list('jobs').filter(j=>j.ref===l.id&&['ready','leased'].includes(j.state)&&['reminder','invitation','moved'].includes(j.type)))
       put('jobs',{...j,state:'cancelled'});
     if(l.access) put('passes',{id:l.access,lesson:l.id,revoked:true});
   };
   const invite=(l,type)=>{
     const token=secret();
     l.access=digest(token);
     // Delivery workers retrieve this invitation only. Never include it in a public listing.
     put('passes',{id:l.access,token,lesson:l.id});
     put('lessons',l);
     const prefix=l.id+'/'+l.version+'/';
     queue(prefix+type,type,l.id);
     for(const min of [1440,60,10]){
       const due=l.start-min*60000;
       if(due>now)queue(prefix+min,'reminder',l.id,due);
     }
   };
   const free=(tid,sid,start,except)=>{
     check(windowOK(teacher(tid),start,now),'Outside teaching hours');
     check(!tx.slots().some(r=>r.lesson!==except&&r.starts===start&&(r.student===sid||r.teacher===tid)),'Slot taken');
   };
   const reserve=(l)=>tx.reserve({teacher:l.teacher,starts:l.start,student:l.student,lesson:l.id});
   const own=(id,actor)=>{
     const l=get('lessons',id);
     check(l&&(actor===l.teacher||actor===l.student),'Access denied');
     return l;
   };
   // Late payments go to review. Never reuse a released reservation.
   for(const o of list('orders')){
     if(['held','pending'].includes(o.state)&&o.until<=now){
      put('orders',{...o,state:'expired'});tx.release(o.id);
      queue('checkout-expired/'+o.id,'checkout-expired',o.id);
     }
   }
   return fn({now,tx,put,get,list,teacher,student,balance,eligible,ledger,queue,audit,invalidate,invite,free,reserve,own});
 });
 return {
  seed:teachers=>run(({get,put})=>{
    for(const t of teachers){
      check(!get('teachers',t.id)&&courses[t.school]&&!(t.id==='ashlyn'&&t.school!=='english'));
      put('teachers',t);
    }
  }),
  catalogue:()=>run(({list})=>list('teachers').filter(t=>t.active).map(({id,name,rate,school,programmes})=>({id,name,rate,school,programmes}))),
  availability:(id,from,days)=>run(({tx,teacher,now})=>slots(teacher(id),now+30*60000,new Set(tx.slots().filter(r=>r.teacher===id).map(r=>r.starts)),from,days)),
  block:(actor,a,b)=>run(({teacher,put,tx,audit})=>{
    const t=teacher(actor);
    check(Number.isSafeInteger(a)&&Number.isSafeInteger(b)&&a<b);
    check(!tx.slots().some(r=>r.teacher===actor&&r.starts<b&&r.starts+hour>a),'Move the existing lesson first');
    put('teachers',{...t,blocks:[...t.blocks,[a,b]]});audit('block',String(a),actor);
  }),
  // Guest details create an unlinked identity. Matching text alone never grants account access.
  enrol:({name,email,locale,zone},intake)=>run(({get,put})=>{
    check(isText(name,90)&&isText(email,254)&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)&&['en','pt-BR'].includes(locale)&&isText(zone,80),'Invalid contact');
    new Intl.DateTimeFormat(locale,{timeZone:zone});
    const prior=intake&&get('intake',intake.id);
    if(prior){
      check(prior.fingerprint===intake.fingerprint,'Intake changed');
      return prior.student;
    }
    const id=randomUUID();
    put('students',{id,name:name.trim(),email:email.toLowerCase(),locale,zone});
    if(intake)put('intake',{id:intake.id,fingerprint:intake.fingerprint,student:id});
    return id;
  }),
  offer:(sid,tid)=>run(({student,teacher,eligible,balance})=>{
    student(sid);
    return {available:balance(tid,sid),prices:(eligible(tid,sid)?[1,5,10,15,20]:[1]).map(n=>quote(teacher(tid).rate,n))};
  }),
  checkout:(sid,{teacher:tid,programme,start,count=1,key,credit=false})=>run(c=>{
    const {now,get,put,free,reserve,teacher,student,balance,eligible,ledger,invite}=c;
    const t=teacher(tid);student(sid);
    check(isText(key,120)&&t.programmes.includes(programme),'Invalid request');
    const id=digest(JSON.stringify([sid,key]));
    const prior=get('orders',id);
    const request=JSON.stringify([tid,programme,start??null,count,credit]);
    if(prior){check(request===prior.request,'Request changed');return prior}
    check(count===1||(!credit&&start==null&&eligible(tid,sid)),'A settled first lesson must have ended');
    const price=quote(t.rate,count);
    const o={id,request,student:sid,teacher:tid,school:t.school,programme,price,start,created:now,until:now+30*60000,state:credit?'credit':'held'};
    if(count===1){
      check(start>now+30*60000,'Choose a later time');
      free(tid,sid,start);reserve(o);
      if(credit){
        check(balance(tid,sid)>0,'No credits');
        ledger('use/'+id,tid,sid,-1);
        invite({id,student:sid,teacher:tid,programme,start,version:0,state:'confirmed',paidBy:'credit'},'invitation');
      }
    }
    return put('orders',o);
  }),
  bind:(id,session)=>run(({get,put,list})=>{
    const o=get('orders',id);
    check(o?.state==='held'&&isText(session,250)&&(!o.session||o.session===session)&&!list('orders').some(x=>x.session===session&&x.id!==id));
    put('orders',{...o,session});
  }),
  // Input only from a provider-specific, independently verified callback.
  settle:({id,event,session,status,total,currency})=>run(c=>{
    const {get,put,queue,tx,ledger,invite,now,student,teacher}=c;
    const o=get('orders',id);
    check(o&&isText(event,255)&&o.session&&o.session===session&&total===o.price.total&&currency===o.price.currency,'Payment mismatch');
    check(['paid','expired','pending','failed'].includes(status),'Unknown payment state');
    if(get('events',event)){check(get('events',event).order===id,'Event mismatch');return o}
    put('events',{id:event,order:id,status,at:now});
    if(['paid','review','refunded'].includes(o.state))return o;
    if(['failed','expired'].includes(o.state)){
      if(status==='paid'){o.state='review';queue('review/'+id,'review',id)}
    } else if(status==='pending'){o.state='pending'}
    else if(status==='failed'){
      o.state='failed';tx.release(id);queue('payment-failed/'+id,'payment-failed',id);
    } else if(status==='expired'){
      o.state='expired';tx.release(id);queue('checkout-expired/'+id,'checkout-expired',id);
    }
    else {
      const t=get('teachers',o.teacher);
      if(!t?.active||(o.price.count===1&&(!tx.slots().some(x=>x.lesson===id)||o.start<=now))){
        o.state='review';queue('review/'+id,'review',id);tx.release(id);
      } else {
        o.state='paid';o.paidAt=now;
        put('receipts',{id,reference:'ASH-'+id.slice(0,16).toUpperCase(),teacher:teacher(o.teacher).name,student:o.student,locale:student(o.student).locale,price:o.price,at:now});
        if(o.price.count>1){
          ledger('package/'+id,o.teacher,o.student,o.price.count);
          queue('receipt/'+id,'receipt',id);
        } else invite({id,student:o.student,teacher:o.teacher,programme:o.programme,start:o.start,version:0,state:'confirmed',paidBy:'card'},'invitation');
      }
    }
    return put('orders',o);
  }),
  move:(actor,id,start,version)=>run(({own,free,tx,reserve,invalidate,invite,audit,now})=>{
    const l=own(id,actor);
    check(l.state==='confirmed'&&l.version===version&&l.start>now&&l.start!==start);
    check(actor===l.teacher||l.start-now>=24*hour,'Contact the school for a late change');
    free(l.teacher,l.student,start,id);
    tx.release(id);invalidate(l);l.start=start;l.version++;reserve(l);invite(l,'moved');audit('moved',id,actor);
  }),
  cancel:(actor,id,version)=>run(({own,now,put,tx,invalidate,queue,ledger,audit})=>{
    const l=own(id,actor);check(l.state==='confirmed'&&l.version===version&&now<l.start);
    const timely=actor===l.teacher||l.start-now>=24*hour;
    invalidate(l);tx.release(id);l.state='cancelled';l.version++;
    if(timely&&l.paidBy==='credit')ledger('return/'+id,l.teacher,l.student,1);
    if(timely&&l.paidBy==='card')queue('refund/'+id,'refund-review',id);
    put('lessons',l);queue('cancel/'+id,'cancelled',id);audit('cancelled',id,actor);
  }),
  resolveRefund:(id,reference)=>run(({get,put,queue,now})=>{
    const o=get('orders',id);
    check(isText(reference,150)&&o?.state==='paid'&&get('lessons',id)?.state==='cancelled'&&get('jobs','refund/'+id));
    put('orders',{...o,state:'refunded',reference,refundedAt:now});queue('refunded/'+id,'refunded',id);
  }),
  join:token=>run(({get,now})=>{
    const pass=get('passes',digest(token)),l=get('lessons',pass?.lesson);
    check(pass&&!pass.revoked&&l?.state==='confirmed'&&now<l.start+hour,'Invitation unavailable');
    return {start:l.start,room:now>=l.start-600000?l.id+'-'+l.version:null};
  }),
  access:(actor,id)=>run(({own,get,now})=>{
    const l=own(id,actor);
    check(l.state==='confirmed'&&now<l.start+hour);
    return {start:l.start,room:now>=l.start-600000?l.id+'-'+l.version:null,moderator:l.teacher===actor};
  }),
  share:(actor,id,title,body)=>run(({own,put,audit,now})=>{
    const l=own(id,actor);
    check(l.teacher===actor&&['confirmed','completed'].includes(l.state)&&isText(title,120)&&isText(body,30000));
    const key=randomUUID();
    put('documents',{id:key,lesson:id,teacher:actor,student:l.student,title,body,at:now});
    audit('shared',key,actor);
  }),
  report:(actor,id,{attendance,result,notes,feedback})=>run(({own,teacher,put,get,now,queue,invalidate,audit})=>{
    const l=own(id,actor);teacher(actor);
    check(l.teacher===actor&&l.state==='confirmed'&&l.start+hour<=now&&!get('reports',id));
    check(['completed','absent','incomplete'].includes(attendance)&&['continue','alternative','review'].includes(result));
    check(typeof notes==='string'&&notes.length<=8000&&typeof feedback==='string'&&feedback.length<=8000);
    put('reports',{id,teacher:actor,student:l.student,result,notes,at:now});
    invalidate(l);put('lessons',{...l,state:attendance,feedback});
    queue('report/'+id,'feedback',id);audit('evaluated',id,actor);
  }),
  campus:sid=>run(({student,list,balance,eligible})=>{
    student(sid);
    return {documents:list('documents').filter(d=>d.student===sid),lessons:list('lessons').filter(x=>x.student===sid).map(({access,...x})=>x),
      receipts:list('receipts').filter(x=>x.student===sid),
      teachers:list('teachers').filter(x=>x.active).map(t=>({id:t.id,eligible:eligible(t.id,sid),balance:balance(t.id,sid)}))};
  }),
  diary:actor=>run(({teacher,list,get,student})=>{
    teacher(actor);return list('lessons').filter(l=>l.teacher===actor).map(({access,...l})=>({...l,name:student(l.student).name,privateReport:get('reports',l.id)}));
  }),
  subscribe:(sid,topics,version)=>run(({student,put,list,now,queue})=>{
    const s=student(sid);
    check(Array.isArray(topics)&&topics.length>0&&topics.every(t=>['english','portuguese','journal','offers'].includes(t))&&isText(version,60));
    const code=secret(),id=digest(code);
    for(const c of list('consent').filter(x=>x.email===s.email&&x.state==='pending'))put('consent',{...c,state:'superseded'});
    put('consent',{id,email:s.email,topics,version,state:'pending',requested:now,code,student:sid});
    queue('confirm/'+id,'opt-in',id);
  }),
  confirm:code=>run(({get,put,now,list})=>{
    const c=get('consent',digest(code));
    check(c?.state==='pending'&&c.requested+24*hour>now);
    for(const prev of list('consent').filter(x=>x.email===c.email&&x.state==='confirmed'))put('consent',{...prev,state:'superseded'});
    put('consent',{...c,state:'confirmed',confirmed:now,code:null});
  }),
  unsubscribe:sid=>run(({student,list,put,now})=>{
    const s=student(sid);
    for(const c of list('consent').filter(x=>x.email===s.email&&['confirmed','pending'].includes(x.state)))put('consent',{...c,state:'withdrawn',code:null,withdrawn:now});
  }),
  audience:topic=>run(({list})=>list('consent').filter(c=>c.state==='confirmed'&&c.topics.includes(topic)).map(c=>c.email))
 };
}
