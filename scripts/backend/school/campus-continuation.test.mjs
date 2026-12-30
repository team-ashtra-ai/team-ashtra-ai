import test from 'node:test';
import assert from 'node:assert/strict';
import {attachDesk, deliveryOutcome, lessonFollowUp, verifiedReturn} from '../../../assets/js/school-desk.mjs';
import {startClass} from '../../../assets/js/lesson-room.mjs';

// Exercise the shipped handlers with no network, credentials, browser or media.
class Element {
  constructor(tag) {
    Object.assign(this,{tag,style:{setProperty(key,value){this[key]=value;}},children:[],dataset:{},value:'',textContent:'',isConnected:true});
  }
  focus() { this.focused=true; }
  get childElementCount() { return this.children.length; }
  get classList() { return {add:(...names)=>{this.className=[this.className,...names].filter(Boolean).join(' ');}}; }
  append(...nodes) { this.children.push(...nodes); }
  add(option) { this.append(option); }
  replaceChildren(...nodes) { this.children=nodes; }
  setAttribute(k,v) { this[k]=v; }
  removeAttribute(k) { delete this[k]; }
  all() { return [this,...this.children.flatMap(x=>x instanceof Element ? x.all() : [])]; }
  contains(el) { return this.all().includes(el); }
  querySelectorAll(tags) { return this.all().filter(x=>tags.split(',').includes(x.tag) ||
    tags===x.tag+'.'+x.className); }
  querySelector(tag) { return this.all().find(x => x.tag===tag || (x.name && tag==='[name="'+x.name+'"]')); }
  closest() { return null; }
  find(text) { return this.all().find(x=>x.textContent===text || x['aria-label']===text); }
  click() { assert.ok(!this.disabled); return this.onclick(); }
  setCustomValidity() {}
  getContext() { return {}; }
  attachShadow() { return this.shadow=new Element('shadow'); }
  showModal() {}
  scrollIntoView() {}
  close() {}
  remove() { this.isConnected=false; }
}
const order='00000000-0000-4000-8000-000000000001';
const pending={order,test:false,total:2500,state:'pending'};
const now='2026-12-28T17:05:00Z';
const lesson={status:'confirmed',id:order,teaching:true,start:'2026-12-28T16:00:00Z',
  end:'2026-12-28T17:00:00Z',subject:'everyday',teacher:'Tutor',name:'Learner',revision:1};
function fixture(t, search='') {
  const host = new Element('main');
  const location={href:'https://ash-tra.com/campus/'+search,assign(url){this.redirect=url;}};
  const globals={document:{body:host,getElementById:()=>null,createElement:tag=>new Element(tag),querySelector:()=>null},
    window:{addEventListener(){},removeEventListener(){}},MutationObserver:class {observe(){} disconnect(){}},
    Option:class extends Element {constructor(label,value){super('option');this.textContent=label;this.value=value;}},
    location,history:{replaceState(state,_,url){this.state=state;location.href=String(url);}}};
  for (const [key,value] of Object.entries(globals)) {
    const old=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(()=>old?Object.defineProperty(globalThis,key,old):delete globalThis[key]);
  }
  return host;
}
test('follow-up only uses eligible roles, completed times and explicit teacher decisions',()=>{
  assert.equal(lessonFollowUp(lesson,now),'report');
  assert.equal(lessonFollowUp({...lesson,status:'cancelled'},now),null);
  assert.equal(lessonFollowUp(lesson,lesson.start),null);
  assert.equal(lessonFollowUp({...lesson,outcome:'absent'},now),null);
  assert.equal(lessonFollowUp({...lesson,teaching:false},now),null);
  assert.equal(lessonFollowUp({...lesson,teaching:false,outcome:'completed'},now,true),'publish');
  const work={...lesson,teaching:false,own:true,homework:'Draft',published:now};
  assert.equal(lessonFollowUp(work,now),'due');
  assert.equal(lessonFollowUp({...work,answer:'Submitted'},now),null);
  assert.equal(lessonFollowUp({...work,own:false,teaching:true,answer:'Done',outcome:'completed'},now),'submitted');
});
test('teacher filters preserve unsaved notes and require an explicit attendance choice',async t=>{
  const host=fixture(t);
  await attachDesk(host,async()=>({role:'staff',now,packages:[],lessons:[lesson,
    {...lesson,id:'second',reported:true,outcome:'completed'}]}),false);
  const attendance=host.all().find(x=>x.name==='outcome');
  assert.equal(attendance.value,'');
  assert.equal(attendance.required,true);
  const notes=host.all().find(x=>x.name==='assessment');
  notes.value='Unsaved notes';
  await host.find('Feedback due · 1').click();
  assert.ok(!host.contains(notes));
  await host.find('All on this page').click();
  assert.ok(host.contains(notes));
  assert.equal(notes.value,'Unsaved notes');
});
test('delivery check distinguishes provider acceptance, failure, unknown and delivery',()=>{
  for(const event of ['sent','delivery_delayed','scheduled']) assert.equal(deliveryOutcome(event),'pending');
  for(const event of ['bounced','failed','complained','suppressed']) assert.equal(deliveryOutcome(event),'attention');
  for(const event of ['delivered','opened','clicked']) assert.equal(deliveryOutcome(event),'delivered');
  assert.equal(deliveryOutcome('other'),'unknown');
});
test('HQ batch only reads accepted messages, checks returned ID and continues after provider error',async t=>{
  const host=fixture(t);
  const calls=[];
  const post=async (path,body)=>{
    if(path.endsWith('school_desk'))return {role:'admin',now,lessons:[],packages:[]};
    if(path.endsWith('school_metrics'))return {schedules:[],delivery:[],subscriptions:{},lateJobs:0,unspent:0};
    if(path.endsWith('notice_settings'))return {rules:{},recent:['sent','sent','sent','failed'].map((status,i)=>
      ({id:String(i),created_at:now,kind:'payment',status,attempts:1}))};
    calls.push([path,body]);
    if(body.message_id==='0') throw Error('offline');
    return {ok:true,event:'delivered',message_id:'2'};
  };
  await attachDesk(host,post,false,true);
  await host.find('Reports').click();
  await host.find('Check recent deliveries').click();
  assert.deepEqual(calls,['0','1','2'].map(message_id=>['/functions/v1/send-approved-email',{action:'delivery',message_id}]));
  assert.ok(host.find('Delivered · 1 / Awaiting delivery · 0 / Needs review · 1 / Unverified · 2'));
});
test('checkout readback refuses wrong IDs, invalid amounts, mode and invented states',()=>{
  for(const bad of [{order:'other'},{test:'false'},{state:'ok'},{total:-1},{total:1.2}])
    assert.equal(verifiedReturn({...pending,...bad},order),null);
  assert.deepEqual(verifiedReturn(pending,order),pending);
});
for (const sandbox of [true,false]) test('cancelled checkout resumes the bound '+(sandbox?'sandbox':'live')+' order only',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const host=fixture(t,'?lang=pt&pack=cancelled&order='+order);
  const calls=[];
  let state='pending';
  const post=async (path,body)=>{
    if(body.p_action==='overview') return {role:'learner',lessons:[],packages:[]};
    if(body.p_action==='order_status') return {...pending,test:sandbox,state};
    calls.push([path,body]);
    return {url:'https://checkout.stripe.com/c/pay/fixture'};
  };
  await attachDesk(host,post,true);
  assert.ok(!location.href.includes(order));
  assert.deepEqual(history.state.campusReturn,{order,pack:'cancelled'});
  await attachDesk(host,post,true);
  assert.ok(!host.find('Consultar opções de aulas'));
  const resume=host.all().find(x=>x.textContent.startsWith('Retomar pagamento'));
  await resume.click();
  assert.deepEqual(calls,[['/functions/v1/lesson-checkout'+(sandbox?'':'?mode=live'),{action:'package',order,language:'pt-BR'}]]);
  state='credited';
  await resume.click();
  assert.equal(calls.length,1);
  assert.ok(!location.href.includes(order));
  assert.ok(location.href.endsWith('?lang=pt'));
  assert.equal(history.state.campusReturn,undefined);
  assert.ok(host.find('Consultar opções de aulas'));
});
test('successful redirect waits for the webhook, refreshes credits and never starts another checkout',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const host=fixture(t,'?pack=returned&order='+order);
  let reads=0;
  await attachDesk(host,async (_,body)=>{
    if(body.p_action==='overview')return {role:'learner',lessons:[],packages:reads ? [
      {purchase:order,test:false,teacher:'Tutor',teacherId:'t',balance:1,quantity:1,reserved:0}] : []};
    assert.equal(body.p_action,'order_status');
    return {...pending,state:++reads===1?'pending':'credited'};
  },false);
  assert.ok(!host.find('View lesson options'));
  t.mock.timers.tick(2500);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(reads,2);
  assert.ok(host.find('Book with a credit'));
  assert.ok(host.find('Renew with Tutor'));
  assert.equal(location.redirect,undefined);
});
test('audio-only fallback, reconnect limit, mute preservation and cleanup', async t=>{
  t.mock.timers.enable({apis:['setTimeout','setInterval']});
  const host=fixture(t);
  const track={kind:'audio',enabled:true,stop(){this.stopped=true;}};
  const requests=[],peers=[];
  const media={getTracks:()=>[track],getAudioTracks:()=>[track],getVideoTracks:()=>[]};
  const old=Object.getOwnPropertyDescriptor(navigator,'mediaDevices');
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{
    async getUserMedia(options){requests.push(options);if(options.video)throw Error('No camera');return media;}
  }});
  const original=globalThis.RTCPeerConnection;
  t.after(()=>{
    if(old) Object.defineProperty(navigator,'mediaDevices',old); else delete navigator.mediaDevices;
    if(original)globalThis.RTCPeerConnection=original;else delete globalThis.RTCPeerConnection;
  });
  globalThis.RTCPeerConnection=class {
    constructor(){peers.push(this);this.iceGatheringState='complete';this.localDescription={sdp:'fixture'};}
    addTrack(t){this.track=t;}
    addTransceiver(kind,options){this.receive=[kind,options.direction];}
    createDataChannel(){return {};}
    async setLocalDescription(){}
    close(){this.closed=true;}
  };
  const events=[];
  startClass({host,lesson:order,teacher:true,post:async(_,body)=>{
    events.push(body.p_input.action);
    return {teacher:true,remote:'remote',ends:new Date(Date.now()+3600000).toISOString()};
  }});
  await host.find('Check devices').click();
  await host.find('Use audio only').click();
  assert.deepEqual(requests,[{audio:true,video:true},{audio:true,video:false}]);
  host.find('Mute').click();
  await host.find('Join lesson').click();
  assert.deepEqual(peers[0].receive,['video','recvonly']);
  for(let i=0;i<3;i++){
    const pc=peers.at(-1);
    pc.connectionState='failed';
    pc.onconnectionstatechange();
    t.mock.timers.tick(1600);
    await new Promise(resolve=>setImmediate(resolve));
  }
  assert.equal(peers.length,3);
  assert.equal(peers.at(-1).track.enabled,false);
  assert.equal(events.filter(action=>action==='start').length,3);
  host.find('Leave').click();
  assert.ok(track.stopped);
  assert.ok(peers.every(p=>p.closed));
});

for (const pt of [false,true]) test('Campus report, publication, homework and privacy · '+(pt?'Portuguese':'English'),async t=>{
  const host=fixture(t);
  const original=globalThis.FormData;
  t.after(()=>{ globalThis.FormData=original; });
  globalThis.FormData=class {
    constructor(form) { return form.all().filter(x=>x.name).map(x=>[x.name,x.value]); }
  };
  const submit=async (field,values)=>{
    const f=host.all().find(x=>x.tag==='form' && x.all().some(el=>el.name===field));
    assert.ok(f,field);
    for(const [name,value] of Object.entries(values)) f.all().find(x=>x.name===name).value=value;
    f.oninput?.();
    f.onsubmit({preventDefault(){}});
    await new Promise(resolve=>setImmediate(resolve));
  };
  const row={...lesson,school:pt?'portuguese':'english',subject:pt?'celpe':'ielts-preparation'};
  let staff=true;
  const actions=[];
  const post=async(path,{p_action:action,p_input:v})=>{
    if(path.endsWith('campus_profile'))return {goals:'Practice writing'};
    if(path.endsWith('campus_progress'))return {role:'learner',students:[{completedLessons:1,
      homeworkAssigned:1,homeworkSubmitted:1,achievements:[],recent:[{programme:row.subject,
        start:row.start,feedback:row.feedback,homework:row.homework,homeworkSubmitted:true,
        teacherNotes:{assessment:'Private text'}}]}]};
    if(action==='overview'){
      const {assessment,decision,outcome,...student}=row;
      return {role:staff?'staff':'learner',now,packages:[],lessons:[staff?{...row}:{...student,own:true,teaching:false}]};
    }
    actions.push([action,v]);
    if(action==='report'&&staff)Object.assign(row,v,{reported:true});
    if(action==='publish'&&staff)Object.assign(row,v,{published:now});
    if(action==='answer'&&!staff)row.answer=v.answer;
    return {ok:true};
  };
  await attachDesk(host,post,pt);
  const notes=host.all().find(x=>x.name==='assessment');
  notes.value='Private text';
  host.all().find(x=>x.tag==='form' && x.contains(notes)).oninput();
  await host.find(pt?'Atualizar':'Refresh').click();
  assert.equal(host.all().find(x=>x.name==='assessment').value,'Private text');
  assert.equal(actions.length,0);
  await submit('outcome',{outcome:'completed',decision:'continue',assessment:'Private text'});
  assert.ok(!host.find(pt?'Descartar alterações não salvas':'Discard unsaved changes'));
  await submit('feedback',{feedback:'Public suggestion',homework:'Write a paragraph'});
  staff=false;
  await attachDesk(host,post,pt);
  assert.ok(host.find('Public suggestion'));
  assert.ok(!host.all().some(x=>x.value==='Private text'));
  await submit('answer',{answer:'My paragraph'});
  assert.equal(row.answer,'My paragraph');
  assert.deepEqual(actions.map(x=>x[0]),['report','publish','answer']);
  assert.ok(actions.every(([,v])=>v.id===order));
  assert.ok(!JSON.stringify(actions.slice(1)).includes('Private text'));
  await host.find(pt?'Progresso':'Progress').click();
  assert.ok(host.find(pt?'Tarefa entregue.':'Homework submitted.'));
  assert.ok(!host.all().some(x=>x.textContent.includes('Private text')));
  staff=true;
  await attachDesk(host,post,pt);
  assert.ok(host.find('My paragraph'));
  assert.ok(!host.all().some(x=>x.name==='homework'));
  await submit('feedback',{feedback:'Updated feedback'});
  assert.equal(actions.at(-1)[1].homework,'Write a paragraph');
});

test('renewal calculates the combined balance per teacher and mode and omits reviewed purchases', async t=>{
  const host=fixture(t,'?view=credits');
  const pack={test:false,quantity:5,teacherId:'a',teacher:'Tutor',balance:2,reserved:0};
  const packages=[pack,{...pack,balance:1},{...pack,teacherId:'b',teacher:'Other',paymentReview:true}];
  await attachDesk(host,async()=>({role:'learner',now,lessons:[],packages}),false);
  assert.ok(!host.find('Renew with Tutor'));
  assert.ok(!host.find('Renew with Other'));
  packages[1].balance=0;
  await host.find('Refresh').click();
  assert.equal(host.all().filter(x=>x.textContent==='Renew with Tutor').length,1);
});

test('HQ distinguishes live key, read permission, webhook configuration and closed sales',async t=>{
  const host=fixture(t);
  const post=async (path,body)=>{
    if(body.p_action==='package_ledger') return {offers:[],orders:[{id:order,created:now,test_only:true,
      total:2500,quantity:1,granted:1,balance:0,refunded:500,review:true},
      {id:'returned',created:now,test_only:true,total:2500,quantity:1,granted:1,balance:0,
        refunded:2500,review:false,reconciled:true}]};
    if(path.endsWith('school_desk'))return {role:'admin',now,lessons:[],packages:[]};
    if(path.endsWith('school_metrics'))return {schedules:[],delivery:[],subscriptions:{},lateJobs:0,unspent:0};
    if(path.endsWith('notice_settings'))return {rules:{},recent:[]};
    assert.equal(path,'/functions/v1/campus-access');
    assert.deepEqual(body,{action:'health'});
    return {liveKey:true,liveRead:false,liveWebhook:false,liveSwitch:false,liveOffer:false};
  };
  await attachDesk(host,post,false,true);
  await host.find('Reports').click();
  await host.find('Reconcile packages').click();
  assert.ok(host.find('Partial refund'));
  assert.ok(host.find('Test refund reconciled'));
  assert.ok(host.find('Review required'));
  await host.find('Check provider settings').click();
  for(const label of ['Recognised','Unverified','Missing or shared','None verified','Sales switch'])
    assert.ok(host.find(label),label);
});

for(const staff of [true,false]) test('optional email settings use the signed-in '+(staff?'teacher':'learner')+' only',async t=>{
  const host=fixture(t);
  const values={day:true,hour:true,ten:true,...(staff?{submission:false,language_pt:false}:{balance:false,feedback:true})};
  const calls=[];
  const post=async(path,body)=>{
    if(path.endsWith('school_desk'))return {role:staff?'staff':'learner',now,lessons:[],packages:[]};
    if(path.endsWith('campus_profile'))return {};
    assert.equal(path,'/rest/v1/rpc/ashtra_mail_preferences');
    calls.push(body);
    if(body.p_kind) values[body.p_kind]=body.p_enabled;
    return {...values};
  };
  await attachDesk(host,post,false);
  assert.deepEqual(calls,[]);
  await host.find('Reminders').click();
  const label=staff?'Homework submitted':'Low credit balance';
  assert.equal(host.find('Turn on · '+(staff?'Low credit balance':'Homework submitted')),undefined);
  await host.find('Turn on · '+label).click();
  assert.ok(host.find('Turn off · '+label));
  if(staff){
    await host.find('Use Brazilian Portuguese').click();
    assert.ok(host.find('Use English'));
    assert.deepEqual(calls.pop(),{p_kind:'language_pt',p_enabled:true});
  } else assert.equal(host.find('Use Brazilian Portuguese'),undefined);
  await host.find('Turn off · 24-hour reminder').click();
  assert.deepEqual(calls,[{},{p_kind:staff?'submission':'balance',p_enabled:true},{p_kind:'day',p_enabled:false}]);
});

test('HQ previews use a fixture, flag bounced mail and require a separate self-proof confirmation',async t=>{
  const host=fixture(t);
  const restore=Object.getOwnPropertyDescriptor(globalThis,'DOMParser');
  const emailNode={nodeName:'TD',childNodes:[],hasAttribute:()=>false,
    getAttribute:key=>key==='style'?"background-color:#17141C;font:normal 22px/27px 'Bodoni Moda',Georgia,serif;display:block;border:url(https://example.invalid);position:fixed":null};
  globalThis.DOMParser=class {parseFromString(){return {body:{childNodes:[emailNode]}}}};
  t.after(()=>restore?Object.defineProperty(globalThis,'DOMParser',restore):delete globalThis.DOMParser);
  const calls=[];
  await attachDesk(host,async(path,body)=>{
    if(path.endsWith('school_desk'))return {role:'admin',now,lessons:[],packages:[]};
    assert.ok(path.endsWith('send-approved-email'));
    calls.push(body);
    if(body.action==='catalogue')return {templates:[{id:'invitation',family:'booking',rule:'booking',subject:['Lesson','Aula']}],
      families:{booking:['Diary','Agenda']},rules:{booking:true},pending:[],
      recent:[{status:'sent',id:order,created_at:now,observed:'bounced',template_key:'lesson_confirmation'}]};
    if(body.action==='preview')return {subject:'Synthetic lesson',preheader:'Sample only',text:'Demo letter',html:'<p>Fixture</p>'};
    return {accepted:true};
  },false,true);
  await host.find('Email centre').click();
  assert.ok(host.find('Check these messages · 1'));
  assert.ok(host.find('Synthetic lesson'));
  await host.find('Mobile').click();
  const style=host.all().find(n=>n.shadow).shadow.children[0].style;
  assert.equal(style['background-color'],'#17141C');
  assert.match(style.font,/Bodoni Moda/);
  assert.equal(style.position,undefined);
  assert.equal(style.border,undefined);
  await host.find('Plain text').click();
  assert.ok(host.find('Demo letter'));
  await host.find('Send myself a sample').click();
  assert.equal(calls.length,2);
  await host.find('Confirm sample').click();
  assert.deepEqual(calls[2],{action:'proof',locale:'en',school:'parent',template:'invitation',confirm:true});
});

test('HQ immediate sandbox is shown only for a linked learner with an active assigned teacher and programme',async t=>{
  const linked=fixture(t,'?section=contacts');
  const contact={id:'synthetic-linked-learner',name:'Synthetic Learner',email:'learner@example.invalid',
    created:now,source:'contact',stage:'new',memo:'',sandboxLearner:true};
  const teacher={id:'synthetic-teacher',name:'Synthetic Teacher',active:true,assigned:true,
    programmes:['ielts-preparation']};
  await attachDesk(linked,async(_,body)=>body.p_action==='contacts'
    ?[contact]:{role:'admin',now,lessons:[],packages:[],teachers:[teacher]},false,true);
  await linked.find('Contacts').click();
  assert.ok(linked.find('Prepare an immediate sandbox lesson'));
  assert.ok(linked.find('Start sandbox lesson'));
  assert.ok(linked.find('ASH-TRA Classroom · default'));
  assert.ok(linked.find('Google Meet'));

  const unlinked=fixture(t,'?section=contacts');
  await attachDesk(unlinked,async(_,body)=>body.p_action==='contacts'
    ?[{...contact,sandboxLearner:false}]:{role:'admin',now,lessons:[],packages:[],teachers:[teacher]},false,true);
  await unlinked.find('Contacts').click();
  assert.equal(unlinked.find('Prepare an immediate sandbox lesson'),undefined);

  const unavailable=fixture(t,'?section=contacts');
  await attachDesk(unavailable,async(_,body)=>body.p_action==='contacts'
    ?[contact]:{role:'admin',now,lessons:[],packages:[],teachers:[{...teacher,assigned:false}]},false,true);
  await unavailable.find('Contacts').click();
  assert.ok(unavailable.find('No linked active teacher and programme are available for a sandbox lesson.'));
  assert.equal(unavailable.find('Start sandbox lesson'),undefined);
});

test('submission history is on demand, scoped to the lesson and reviewed per version', async t=>{
  const host=fixture(t);
  const item={...lesson,outcome:'completed',reported:true,homework:'Write',answer:'Second',published:now};
  const calls=[];
  await attachDesk(host,async(_,body)=>{
    calls.push(body);
    if(body.p_action==='history') return [
      {version:2,answer:'Second',submitted_at:now},
      {version:1,answer:'First draft',feedback:'Check tense',reviewed_at:now}];
    return {role:'staff',now,packages:[],lessons:[item]};
  },false);
  assert.ok(!host.find('First draft'));
  await host.find('Submission history and feedback').click();
  assert.equal(calls.at(-1).p_input.id,lesson.id);
  assert.ok(host.find('First draft'));
  assert.ok(host.find('Check tense'));
  assert.equal(host.all().filter(x=>x.textContent==='Publish feedback for this answer').length,1);
});
test('Portuguese learner sees teacher feedback without review controls',async t=>{
  const host=fixture(t);
  const item={...lesson,teaching:false,own:true,homework:'Escreva',answer:'Resposta',published:now};
  await attachDesk(host,async(_,body)=>body.p_action==='history'
    ? [{version:1,answer:'Resposta',feedback:'Bom trabalho',reviewed_at:now}]
    : {role:'learner',now,packages:[],lessons:[item]},true);
  await host.find('Histórico de entregas e feedback').click();
  assert.ok(host.find('Bom trabalho'));
  assert.ok(!host.find('Publicar feedback para esta resposta'));
});

test('only a reconciled zero-balance test refund allows a new quote without reusing credits', async t=>{
  const host=fixture(t,'?view=credits');
  const item={test:true,testRefundClosed:true,paymentReview:true,balance:0,teacherId:'t',teacher:'Tutor',quantity:1,reserved:1};
  await attachDesk(host,async()=>({role:'learner',now,lessons:[],packages:[item]}),false);
  assert.ok(host.find('Test payment fully refunded'));
  assert.ok(host.find('Renew with Tutor'));
  assert.ok(!host.find('Book with a credit'));
  item.test=false;
  await host.find('Refresh').click();
  assert.ok(host.find('Payment under review'));
  assert.ok(!host.find('Renew with Tutor'));
});

test('Portuguese credit summary distinguishes restored balance from reservations', async t=>{
  const host=fixture(t,'?view=credits');
  const item={test:true,balance:1,teacherId:'t',teacher:'Tutor',quantity:1,reserved:0};
  await attachDesk(host,async()=>({role:'learner',now,lessons:[],packages:[item]}),true);
  assert.ok(host.find('Aulas compradas: 1 · Créditos disponíveis: 1 · Reservas: 0'));
  assert.ok(host.find('Agendar com crédito'));
});

test('an unavailable overview can be retried without signing in again', async t=>{
  const host=fixture(t);
  let attempts=0;
  await attachDesk(host,async()=>{
    if(!attempts++)throw Error('unavailable');
    return {role:'learner',now,lessons:[],packages:[]};
  },false);
  assert.ok(host.find('Workspace unavailable'));
  assert.equal(host.find('Credits'),undefined);
  await host.find('Refresh').click();
  assert.ok(host.find('My lessons'));
  await host.find('Book a lesson').click();
  assert.equal(host.dataset.section,'packages');
  assert.ok(host.find('View lesson options'));
  assert.equal(attempts,2);
});
test('a portal link opens progress and a failed profile request leaves lessons usable',async t=>{
  const host=fixture(t);
  location.pathname='/portal/progress/';
  const calls=[];
  await attachDesk(host,async path=>{
    calls.push(path.split('/').pop());
    if(path.endsWith('school_desk'))return {role:'learner',now,lessons:[],packages:[]};
    if(path.endsWith('campus_progress'))return {role:'learner',students:[]};
    throw Error('profile unavailable');
  },true);
  assert.equal(host.dataset.section,'progress');
  assert.deepEqual(calls,['ashtra_school_desk','ashtra_campus_progress']);
  await host.find('Perfil').click();
  assert.ok(host.all().some(x=>x.textContent.startsWith('Não foi possível concluir')));
  await host.find('Aulas').click();
  assert.ok(host.find('Agendar aula'));
  assert.equal(calls.length,3);
});
test('teacher review is a read until that teacher explicitly confirms hours',async t=>{
  const host=fixture(t,'?view=credits');
  const calls=[];
  await attachDesk(host,async(path,body)=>{
    if(path.endsWith('school_desk'))return {role:'staff',now,lessons:[],packages:[]};
    calls.push(body.p_action);
    return [];
  },false);
  assert.equal(host.dataset.section,'lessons');
  assert.equal(host.find('Book a lesson'),undefined);
  await host.find('Review and confirm hours').click();
  assert.equal(host.dataset.section,'hours');
  assert.deepEqual(calls,['list']);
});

test('course office keeps its controls across diary refresh and navigation',async t=>{
  const host=fixture(t);
  const office=new Element('section');
  const control=new Element('input');
  control.value='Current draft';
  office.append(control);
  document.getElementById=id=>id==='course-office'?office:null;
  location.pathname='/portal/documents/';
  await attachDesk(host,async()=>({role:'learner',now,lessons:[],packages:[]}),false);
  assert.equal(host.dataset.section,'office');
  assert.ok(host.all().find(x=>x.className==='sd-pane').contains(office));
  await host.find('Lessons').click();
  await host.find('Refresh').click();
  await host.find('Course office').click();
  assert.equal(host.dataset.section,'office');
  assert.equal(host.all().filter(x=>x===office).length,1);
  assert.equal(control.value,'Current draft');
});

import {balances,conflicts,dayKey,period,priceOptions} from '../../../assets/js/student-planner.mjs';

test('civil months, Monday weeks, leap day and DST use the selected time zone',()=>{
  assert.equal(dayKey('2028-03-01T01:00Z','America/Sao_Paulo'),'2028-02-29');
  assert.equal(dayKey('2028-03-01T01:00Z','Asia/Tokyo'),'2028-03-01');
  assert.equal(period('2028-01-31','month',1).anchor,'2028-02-01');
  assert.equal(period('2027-01-01','month',-1).anchor,'2026-12-01');
  assert.equal(period('2026-03-08','week',1).days[0],'2026-03-09');
  assert.equal(period('2027-02-01','month').days.length,28);
  assert.equal(period('2026-08-15','month').days.length,42);
});

test('review, expiry, test mode and unsupported prices do not inflate usable balances or offers',()=>{
  const p={balance:2,test:false};
  assert.deepEqual(balances([p,{...p,test:true},{...p,paymentReview:true},{...p,expiresAt:now},
    {...p,expiresAt:'bad'},{balance:2},{...p,balance:-1}],now),{available:2,test:2,held:2});
  assert.deepEqual(priceOptions([20,15,5,8,10,1].map(quantity=>({quantity,total:quantity*2500})))
    .map(p=>p.quantity),[1,5,10,15,20]);
  assert.deepEqual(priceOptions([{quantity:1,total:0},{quantity:5,total:4.2}]),[]);
  assert.equal(conflicts([lesson],'2026-12-28T16:30Z','other','other',true),true);
  assert.equal(conflicts([lesson],'2026-12-28T17:00Z','other','other',true),false);
});

for(const pt of [false,true]) test('student calendar filters both schools and confirms only checked slots '+(pt?'PT':'EN'),async t=>{
  const host=fixture(t);
  const teacher='11111111-1111-4111-8111-111111111111';
  const choice='2099-01-05T16:00:00.000Z';
  const pack={purchase:order,teacher:'Tutor',teacherId:teacher,balance:2,test:false,quantity:5,reserved:0,
    school:'english',paid:now,total:12500,currency:'USD'};
  const labels=(en,br)=>host.find(pt?br:en);
  const calls=[];
  t.mock.method(globalThis,'fetch',async url=>{
    const english=url.searchParams.get('school')==='english';
    return {ok:true,json:async()=>({calendar_checked:true,slots:[{starts_at:choice,
      teacher_id:english?teacher:'other',teacher_name:english?'Tutor':'Docente B',
      programme_key:english?'academic-english':'celpe'}]})};
  });
  const post=async(path,body)=>{
    if(body.p_action==='overview')return {role:'learner',now,packages:[pack],lessons:[{...lesson,own:true,
      teaching:false,teacherId:teacher,school:'english',outcome:'completed',published:now,feedback:'Read more',homework:'Read chapter 1'}]};
    calls.push([path,body]);
    return {};
  };
  await attachDesk(host,post,pt);
  assert.ok(labels('Latest feedback','Feedback mais recente'));
  await labels('Open calendar','Abrir agenda').click();
  assert.equal(host.dataset.section,'schedule');
  await labels('Week','Semana').click();
  await labels('Available times','Horários disponíveis').click();
  const school=host.querySelector('[name="school"]');
  school.value='portuguese';school.onchange();
  assert.ok(host.find('CELPE-Bras · Docente B'));
  assert.equal(host.find('Academic English · Tutor'),undefined);
  school.value='english';school.onchange();
  await labels('Choose time','Escolher horário').click();
  assert.equal(host.dataset.section,'packages');
  assert.equal(new URL(location.href).searchParams.get('start'),choice);
  assert.ok(labels('Download accepted contract','Baixar contrato aceito'));
  assert.ok(labels('Print or save PDF receipt','Imprimir ou salvar comprovante em PDF'));
  await labels('Book with a credit','Agendar com crédito').click();
  assert.ok(labels('Use one credit','Usar um crédito'));
  assert.equal(host.querySelector('[name="platform"]').value,'ashtra_classroom');
  assert.equal(calls.length,0);
  const f=host.all().find(x=>x.tag==='form' && x.querySelector('[name="slot"]'));
  const original=globalThis.FormData;
  globalThis.FormData=class extends Map{constructor(){super([['slot','0'],['platform','google_meet']]);}};
  try {f.onsubmit({preventDefault(){}});await new Promise(resolve=>setImmediate(resolve));}
  finally {globalThis.FormData=original;}
  assert.equal(calls.length,1);
  assert.match(calls[0][0],/check-slot/);
  assert.equal(calls[0][1].start,choice);
  assert.equal(host.querySelector('[name="slot"]'),undefined);
});
test('student next lesson includes later overview pages without duplicating credits',async t=>{
  const host=fixture(t);
  const past=Array.from({length:80},(_,id)=>({...lesson,id,own:true,teaching:false}));
  const next={...lesson,id:81,own:true,teaching:false,start:'2027-01-03T12:00Z',end:'2027-01-03T13:00Z'};
  await attachDesk(host,async(_,body)=>({role:'learner',now,packages:[],lessons:body.p_input.page?[next]:past}),false);
  assert.ok(host.find('Next lesson'));
  await host.find('View lesson').click();
  assert.equal(host.all().find(x=>x.dataset.lesson===81).focused,true);
});

for(const role of ['learner','staff'])test(role+' saves the shared lesson platform without booking another credit',async t=>{
  const host=fixture(t);
  const current={...lesson,id:'shared-platform-lesson',revision:3,status:'confirmed',
    start:'2099-01-07T12:00Z',end:'2099-01-07T13:00Z',open:false,
    own:role==='learner',teaching:role==='staff',classroomPlatform:'ashtra_classroom'};
  const calls=[];
  const post=async(path,{p_action,p_input})=>{
    if(p_action==='overview')return {role,now,packages:[],lessons:[current]};
    calls.push([path,p_action,p_input]);
    if(p_action==='set_platform')current.classroomPlatform=p_input.platform;
    if(path.includes('sync-participant'))return {synced:true};
    return {ok:true};
  };
  await attachDesk(host,post,false);
  const disclosure=host.all().find(x=>x.tag==='details'&&x.all().some(y=>y.textContent==='Choose lesson platform'));
  disclosure.open=true;
  const form=host.all().find(x=>x.tag==='form'&&x.querySelector('[name="platform"]'));
  const original=globalThis.FormData;
  globalThis.FormData=class extends Map{constructor(){super([['platform','google_meet']]);}};
  try {form.onsubmit({preventDefault(){}});await new Promise(resolve=>setImmediate(resolve));}
  finally {globalThis.FormData=original;}
  const change=calls.find(([,action])=>action==='set_platform');
  assert.ok(change);
  assert.deepEqual(change[2],{id:current.id,revision:3,platform:'google_meet'});
  assert.ok(calls.some(([path])=>path.includes('sync-participant')));
  assert.equal(calls.some(([,action])=>action==='redeem'),false);
  assert.ok(host.find('Platform · Google Meet'));
});

for(const school of ['english','portuguese'])test('verified '+school+' reservation, move and cancellation refresh the learner balance',async t=>{
  const host=fixture(t,'?view=credits');
  const pack={purchase:order,teacher:'Tutor',teacherId:'t',balance:1,test:false,quantity:1,reserved:0,school};
  const programme=school==='english'?'academic-english':'celpe';
  const times=['2099-01-07T12:00:00Z','2099-01-08T13:00:00Z'];
  const events=[],actions=[];
  t.mock.method(globalThis,'fetch',async()=>({ok:true,json:async()=>({calendar_checked:true,slots:times.map(starts_at=>({
    starts_at,teacher_id:'t',teacher_name:'Tutor',programme_key:programme,school}))})}));
  const post=async(path,{p_action:a,p_input:v,start})=>{
    if(a==='overview')return {role:'learner',now,packages:[pack],lessons:[...events]};
    if(path.endsWith('check-slot'))return {proof:'checked-'+start};
    actions.push([a,v]);
    if(a==='redeem') {
      events.push({...lesson,id:'lesson-id',own:true,teaching:false,pack:true,school,test:false,teacherId:'t',subject:programme});
      pack.balance--;pack.reserved++;
    }
    if(a==='move'||a==='redeem')Object.assign(events[0],{start:v.start,end:new Date(Date.parse(v.start)+3600000).toISOString()});
    if(a==='cancel'){events[0].status='cancelled';pack.balance++;pack.reserved--;}
  };
  const submit=async (name,value)=>{
    const f=host.all().find(x=>x.tag==='form' && x.querySelector('[name="'+name+'"]'));
    const original=globalThis.FormData;
  globalThis.FormData=class extends Map{constructor(){super([[name,value],...(name==='slot'?[['platform','google_meet']]:[])]);}};
    try {f.onsubmit({preventDefault(){}});await new Promise(resolve=>setImmediate(resolve));}
    finally {globalThis.FormData=original;}
  };
  await attachDesk(host,post,false);
  await host.find('Book with a credit').click();
  await submit('slot','0');
  assert.equal(host.find('Book with a credit'),undefined);
  await host.find('Lessons').click();
  await host.find('Reschedule').click();
  await submit('slot','0');
  await submit('reason','Schedule change');
  assert.deepEqual(actions.map(x=>x[0]),['redeem','move','cancel']);
  assert.equal(actions[0][1].platform,'google_meet');
  assert.deepEqual(actions.map(x=>x[1].id),[order,'lesson-id','lesson-id']);
  assert.deepEqual(actions.slice(0,2).map(x=>x[1].proof),times.map(x=>'checked-'+x));
  await host.find('Credits').click();
  assert.ok(host.find('Book with a credit'));
});
test('five server quotes are comparable without enabling closed checkout',async t=>{
  const host=fixture(t,'?view=credits');
  const calls=[];
  await attachDesk(host,async(path,{p_action:a})=>{
    if(a==='overview')return {role:'learner',now,packages:[],lessons:[]};
    if(path.includes('availability'))return {enabled:false};
    calls.push(a);
    return {test:true,currency:'USD',teachers:[{teacher:'Tutor',teacherId:'t',school:'english',
      programmes:['academic-english'],prices:[20,5,1,10,15].map(quantity=>({quantity,total:quantity*2345}))}]};
  },false);
  await host.find('View lesson options').click();
  assert.deepEqual(calls,['catalogue']);
  assert.equal(host.all().filter(x=>x.textContent==='Quote only').length,5);
  assert.equal(host.all().filter(x=>x.textContent.endsWith('23.45 per lesson')).length,5);
  assert.equal(location.redirect,undefined);
});

test('teacher date and assigned learner filters keep the correct report and unsaved draft',async t=>{
  const host=fixture(t);
  const tomorrow={...lesson,id:'second',student:'b',name:'Student B',start:'2026-12-29T16:00Z',end:'2026-12-29T17:00Z'};
  await attachDesk(host,async()=>({role:'staff',now,lessons:[{...lesson,student:'a'},tomorrow],packages:[]}),false);
  const notes=host.querySelector('[name="assessment"]');
  notes.value='Private draft';
  const date=host.querySelector('[name="teaching-date"]');
  const select=host.querySelector('[name="assigned"]');
  date.value='2026-12-29';date.onchange();
  select.value='a';select.onchange();
  assert.equal(host.all().some(x=>x.dataset.lesson==='second'),false);
  await host.find('Prepare lesson').click();
  assert.ok(host.all().find(x=>x.dataset.lesson==='second').focused);
  assert.equal(host.querySelector('[name="assessment"]').value,'Private draft');
});
test('materials require an assigned lesson and explicit retrieval; learner cannot upload or withdraw',async t=>{
  const host=fixture(t);
  location.pathname='/portal/materials/';
  const calls=[];
  const own={...lesson,own:true,teaching:false};
  await attachDesk(host,async(path,body)=>{
    if(body.p_action==='overview')return {role:'learner',now,packages:[],lessons:[
      own,{...own,id:'other',own:false},{...own,id:'past',status:'cancelled'}]};
    calls.push(body);
    return [{file:'example.pdf',title:'Reading',published:now}];
  },false,false,async()=>{throw Error('Unexpected download');});
  assert.equal(host.dataset.section,'materials');
  assert.equal(host.all().filter(x=>x.textContent==='Show files').length,1);
  assert.equal(calls.length,0);
  await host.find('Show files').click();
  assert.deepEqual(calls,[{p_action:'list',p_input:{lesson:order}}]);
  assert.ok(host.find('Reading · PDF'));
  assert.equal(host.find('Withdraw'),undefined);
  assert.equal(host.find('Share with student'),undefined);
  const search=host.querySelector('[name="search"]');
  search.value='unknown';search.oninput();assert.ok(host.find('No matching lessons.'));
  search.value='tutor';search.oninput();assert.ok(host.find('Reading · PDF'));
});
test('learner progress excludes private notes even if an unexpected field is returned',async t=>{
  const host=fixture(t);
  await attachDesk(host,async path=>path.endsWith('school_desk')?{role:'learner',now,packages:[],lessons:[]}:
    {role:'learner',students:[{completedLessons:1,homeworkAssigned:2,homeworkSubmitted:1,achievements:[],
      recent:[{programme:'everyday',start:now,teacherNotes:{assessment:'private draft'},feedback:'Shared item'}]}]},false);
  await host.find('Progress').click();
  assert.equal(host.querySelector('progress').value,1);
  assert.ok(host.all().some(x=>x.textContent.includes('Shared item')));
  assert.ok(!host.all().some(x=>x.textContent.includes('private draft')));
});
for(const late of [true,false])test('classroom microphone switch '+(late?'cleans up a late device':'preserves mute and releases prior track'),async t=>{
  const host=fixture(t);
  const device=id=>({kind:'audio',enabled:true,getSettings:()=>({deviceId:id}),stop(){this.stopped=true;}});
  const a=device('one'),b=device('two');
  const original=Object.getOwnPropertyDescriptor(navigator,'mediaDevices');
  const tracks=[a];
  let resolve;
  const switched=new Promise(done=>{resolve=done;});
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{
    enumerateDevices:async()=>['one','two'].map(deviceId=>({kind:'audioinput',deviceId,label:deviceId})),
    getUserMedia:async opts=>{
      if(opts.audio===true)return {getTracks:()=>tracks,getAudioTracks:()=>tracks,getVideoTracks:()=>[],
        addTrack:x=>tracks.push(x),removeTrack:x=>tracks.splice(tracks.indexOf(x),1)};
      assert.equal(opts.audio.deviceId.exact,'two');
      return switched;
    },
  }});
  t.after(()=>original?Object.defineProperty(navigator,'mediaDevices',original):delete navigator.mediaDevices);
  startClass({host,lesson:order,teacher:false,post:async()=>{throw Error('Preview must be local');}});
  await host.find('Use audio only').click();
  host.find('Mute').click();
  const select=host.all().find(x=>x.tag==='select'&&x.value==='one');
  select.value='two';
  const changing=select.onchange();
  assert.equal(host.find('Join lesson').disabled,true);
  if(late)host.find('Leave').click();
  resolve({getTracks:()=>[b]});
  await changing;
  if(!late){
    assert.equal(b.enabled,false);
    assert.deepEqual(tracks,[b]);
    assert.equal(host.find('Join lesson').disabled,false);
    host.find('Leave').click();
  }
  assert.ok(a.stopped&&b.stopped);
});

test('two simulated classroom peers exchange writing and close without saving attendance automatically',async t=>{
  t.mock.timers.enable({apis:['setTimeout','setInterval']});
  const host=fixture(t);
  const original=Object.getOwnPropertyDescriptor(navigator,'mediaDevices');
  const rtc=globalThis.RTCPeerConnection;
  const tracks=[],peers=[],actions=[],exits=[];
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{
    getUserMedia:async()=>{
      const track={kind:'audio',enabled:true,stop(){this.stopped=true;}};
      tracks.push(track);
      return {getTracks:()=>[track],getAudioTracks:()=>[track],getVideoTracks:()=>[]};
    },
  }});
  t.after(()=>{
    if(original)Object.defineProperty(navigator,'mediaDevices',original);else delete navigator.mediaDevices;
    if(rtc)globalThis.RTCPeerConnection=rtc;else delete globalThis.RTCPeerConnection;
  });
  globalThis.RTCPeerConnection=class {
    constructor(){peers.push(this);this.iceGatheringState='complete';}
    addTrack(){}
    addTransceiver(){}
    createDataChannel(){return this.channel={readyState:'open'};}
    async setRemoteDescription(description){this.remote=description;}
    async setLocalDescription(){this.localDescription={sdp:this.remote?'answer':'offer'};this.signalingState=this.remote?'stable':'have-local-offer';}
    close(){this.closed=true;}
  };
  const signals={};
  let closed=false;
  window.confirm=()=>true;
  const rooms=[];
  for(const teacher of [true,false]){
    const id=teacher?'a':'b',remote=teacher?'b':'a';
    startClass({host,teacher,pt:!teacher,lesson:order,onExit:()=>exits.push(id),post:async(_,{p_input:q})=>{
      actions.push(q.action);
      if(q.action==='signal')signals[q.to]=q.sdp;
      if(q.action==='end')closed=true;
      return {teacher,closed,remote,sdp:signals[id],ends:new Date(Date.now()+3600000).toISOString()};
    }});
    const dialog=host.querySelectorAll('dialog').at(-1);
    rooms.push(dialog);
    await dialog.find(teacher?'Use audio only':'Usar só o áudio').click();
    await dialog.find(teacher?'Join lesson':'Entrar na aula').click();
  }
  assert.deepEqual(signals,{a:'answer',b:'offer'});
  const sender=peers[0].channel;
  const receiver={readyState:'open',send:value=>sender.onmessage({data:value})};
  sender.send=value=>receiver.onmessage({data:value});
  peers[1].ondatachannel({channel:receiver});
  receiver.onopen();sender.onopen();
  const writing=rooms[0].querySelector('textarea');
  writing.value='Example paragraph';writing.oninput();
  assert.equal(rooms[1].querySelector('textarea').value,'Example paragraph');
  await rooms[0].find('End for everyone').click();
  t.mock.timers.tick(1600);
  await new Promise(resolve=>setImmediate(resolve));
  assert.ok(rooms[1].find('Aula encerrada'));
  assert.ok(tracks.every(x=>x.stopped)&&peers.every(x=>x.closed));
  rooms[0].find('Leave').click();rooms[1].find('Sair').click();
  assert.deepEqual(exits,['a','b']);
  assert.ok(!actions.includes('report'));
});

for(const pt of [false,true])test('HQ overview and device status are read-only · '+(pt?'pt':'en'),async t=>{
  const host=fixture(t);
  const calls=[];
  await attachDesk(host,async path=>{
    calls.push(path);
    return {role:'admin',now,lessons:[],packages:[],leads:4,unassigned:1,calendarReview:[],liveEnabled:0,openSessions:0};
  },pt,true,undefined,undefined,{deviceStatus:async()=>true});
  assert.ok(host.find(pt?'Ambas as escolas':'Both schools'));
  assert.equal(host.find(pt?'Suporte no Campus':'Campus support').href,'/campus/?section=office&pane=help'+(pt?'&lang=pt':''));
  await host.find(pt?'Segurança da conta':'Account security').click();
  assert.ok(host.find(pt?'Sua sessão está salva neste navegador. Saia para removê-la.':'Sign-in is saved on this browser. Sign out to remove it.'));
  assert.equal(calls.length,1);
  assert.match(calls[0],/school_desk$/);
});

test('HQ clears the previous overview if a refresh returns a non-admin role',async t=>{
  const host=fixture(t);
  let role='admin';
  await attachDesk(host,async()=>({role,now,lessons:[],packages:[]}),false,true);
  assert.ok(host.find('Live offers enabled'));
  role='staff';
  await host.find('Refresh').click();
  assert.ok(!host.find('Live offers enabled'));
  assert.ok(!host.find('Operations'));
  assert.ok(host.find('Administrator access required'));
});

for(const pt of [false,true])test('Launch review is read-only and clears failed diagnostics · '+(pt?'pt':'en'),async t=>{
  const host=fixture(t,'?section=launch');
  const calls=[];
  await attachDesk(host,async(path,body)=>{
    calls.push([path,body]);
    if(path.endsWith('school_desk'))return {role:'admin',now,lessons:[],packages:[],liveEnabled:0,
      teachers:[{active:true,assigned:true,coverage:{school:"english",confirmedAt:now}},{active:true,assigned:true,coverage:{school:"portuguese"}},{active:false,assigned:false,coverage:{school:"english"}}]};
    if(calls.length===2)return {sender:true,liveSwitch:false,liveRead:'true',other:'private value'};
    throw Error('offline');
  },pt,true);
  assert.equal(host.dataset.section,'launch');
  assert.equal(calls.length,1);
  assert.ok(host.find(pt?'1 / 1 docentes ativos vinculados confirmaram':'1 / 1 active linked teachers confirmed'));
  assert.ok(host.find(pt?'0 / 1 docentes ativos vinculados confirmaram':'0 / 1 active linked teachers confirmed'));
  assert.ok(host.find(pt?'Escola de Inglês · Horários de aula':'English School · Teaching hours'));
  assert.ok(host.find(pt?'Escola de Português · Horários de aula':'Portuguese School · Teaching hours'));
  assert.ok(host.find(pt?'Ofertas ativas em produção · 0':'Live offers enabled · 0'));
  assert.ok(host.find(pt?'Revisões da agenda · Indisponível':'Calendar reviews listed · Unavailable'));
  const check=host.find(pt?'Conferir configurações':'Check provider settings');
  await check.click();
  assert.ok(host.find(pt?'Configurado':'Set'));
  assert.ok(host.find(pt?'Desativada':'Off'));
  assert.ok(!host.find(pt?'Verificada':'Verified'));
  assert.ok(!host.find('private value'));
  await check.click();
  assert.ok(!host.find(pt?'Configurado':'Set'));
  assert.ok(host.find(pt?'Configurações indisponíveis. Tente novamente.':'Settings unavailable. Try the check again.'));
  assert.deepEqual(calls.slice(1),Array(2).fill(['/functions/v1/campus-access',{action:'health'}]));
});

// Enable the actual browser navigation wiring in the fixture, including history.
for (const pt of [false,true]) test('HQ can change sections with browser history and no course office · '+(pt?'pt':'en'),async t=>{
  const host=fixture(t,'?section=launch');
  location.href='https://ash-tra.com/'+(pt?'pt-br/':'')+'school-admin/?section=launch';
  host.ownerDocument=document;
  history.pushState=history.replaceState;
  const prior=Object.getOwnPropertyDescriptor(globalThis,'matchMedia');
  Object.defineProperty(globalThis,'matchMedia',{value:()=>({matches:false,addEventListener(){}}),configurable:true});
  t.after(()=>prior?Object.defineProperty(globalThis,'matchMedia',prior):delete globalThis.matchMedia);
  const methods={before:Element.prototype.before,append:Element.prototype.append,querySelector:Element.prototype.querySelector};
  Element.prototype.before=function(){};
  Element.prototype.append=function(...children){for(const child of children)if(child instanceof Element)child.parentElement=this;methods.append.apply(this,children);};
  Element.prototype.querySelector=function(selector){
    if(selector==='[aria-pressed=true]')return this.all().find(el=>el['aria-pressed']==='true');
    return methods.querySelector.call(this,selector);
  };
  t.after(()=>{for(const [key,value] of Object.entries(methods))value?Element.prototype[key]=value:delete Element.prototype[key];});
  await attachDesk(host,async()=>({role:'admin',now,lessons:[],packages:[],teachers:[]}),pt,true);
  assert.equal(host.dataset.section,'launch');
  await host.find(pt?'Aulas':'Lessons').click();
  assert.equal(host.dataset.section,'lessons');
  assert.equal(new URL(location.href).pathname,(pt?'/pt-br':'')+'/admin/lessons/');
  await host.find(pt?'Revisão de lançamento':'Launch review').click();
  assert.equal(host.dataset.section,'launch');
  assert.equal(new URL(location.href).pathname,(pt?'/pt-br':'')+'/admin/launch/');
  assert.ok(!host.find(pt?'Não foi possível concluir. Atualize para conferir o registro ou fale com a escola.':'We couldn’t complete that action. Refresh to check the current record, or contact the school.'));
});

for (const pt of [false,true]) test('HQ teaching hours read the roster without teacher-only RPC · '+(pt?'pt':'en'),async t=>{
  const host=fixture(t,'?section=hours');
  const calls=[];
  await attachDesk(host,async(path,body)=>{
    calls.push([path,body]);
    if(path.endsWith('school_desk'))return {role:'admin',now,lessons:[],packages:[],teachers:[
      {active:true,assigned:true,coverage:{school:'english',confirmedAt:now}},
      {active:true,assigned:true,coverage:{school:'portuguese',confirmedAt:now}}]};
    throw Error('Teacher-only RPC must not be called by HQ');
  },pt,true);
  assert.equal(host.dataset.section,'hours');
  assert.ok(host.find(pt?'Horários das escolas':'School teaching schedules'));
  assert.ok(host.find(pt?'1 / 1 docentes ativos vinculados confirmaram':'1 / 1 active linked teachers confirmed'));
  assert.equal(calls.length,1);
  await host.find(pt?'Revisão de lançamento':'Launch review').click();
  assert.equal(host.dataset.section,'launch');
});
