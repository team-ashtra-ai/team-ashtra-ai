import test from 'node:test';
import assert from 'node:assert/strict';
import {attachDesk, deliveryOutcome, lessonFollowUp, verifiedReturn} from '../../../assets/js/school-desk.mjs';
import {startClass} from '../../../assets/js/lesson-room.mjs';

// Exercise the shipped handlers with no network, credentials, browser or media.
class Element {
  constructor(tag) {
    Object.assign(this,{tag,children:[],dataset:{},value:'',textContent:'',isConnected:true});
  }
  append(...nodes) { this.children.push(...nodes); }
  add(option) { this.append(option); }
  replaceChildren(...nodes) { this.children=nodes; }
  setAttribute(k,v) { this[k]=v; }
  removeAttribute(k) { delete this[k]; }
  all() { return [this,...this.children.flatMap(x=>x instanceof Element ? x.all() : [])]; }
  contains(el) { return this.all().includes(el); }
  querySelector(tag) { return this.all().find(x => x.tag===tag); }
  find(text) { return this.all().find(x=>x.textContent===text); }
  click() { assert.ok(!this.disabled); return this.onclick(); }
  setCustomValidity() {}
  getContext() { return {}; }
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
  const globals={document:{body:host,createElement:tag=>new Element(tag),querySelector:()=>null},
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
