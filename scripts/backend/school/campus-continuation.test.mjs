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
