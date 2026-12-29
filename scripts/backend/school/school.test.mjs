import {test} from 'node:test';
import assert from 'node:assert/strict';
import {memory} from './store.mjs';
import {school,pilotTeachers} from './school.mjs';
import {hour,local} from './schedule.mjs';
import {deliver} from './delivery.mjs';
import {stripeTest} from './stripe.mjs';
const monday=Date.parse('2030-01-07T10:00:00Z'), start=monday+48*hour;
const details={name:'Test <student>',email:'test@example.invalid',locale:'pt-BR',zone:'Asia/Tokyo'};
async function setup(){
  let now=monday-hour;
  const db=memory(),clock=()=>now,api=school(db,clock);
  await api.seed(pilotTeachers().map(t=>({...t,active:true,rate:2500})));
  const sid=await api.enrol(details);
  const order=(data={},s=sid)=>api.checkout(s,{teacher:'ashlyn',programme:'ielts',start,key:'first',...data});
  const pay=async(o)=>{
    const session='cs_test_'+o.id;
    await api.bind(o.id,session);
    const p={id:o.id,session,total:o.price.total,event:'evt_'+o.id,currency:'usd',status:'paid'};
    await api.settle(p);await api.settle(p);return p;
  };
  const inbox=[];
  const flush=async()=>{while(await deliver(db,clock,async m=>{inbox.push(m);return true},'https://school.invalid')){}};
  return {db,clock,api,sid,order,pay,at:t=>now=t,flush,inbox};
}
test('a São Paulo week, local dates, a partial block and a holiday',async()=>{
  const {api}=await setup();
  const times=await api.availability('ashlyn',monday,7);
  assert.equal(times.length,50);
  assert.equal(times.filter(t=>local(t).date==='2030-01-09').length,6);
  assert.equal(local(times.at(-1)).hour,17);
  await api.block('ashlyn',start+1,start+1000);
  await api.block('ashlyn',monday,monday+24*hour);
  assert.equal((await api.availability('ashlyn',monday,7)).length,38);
  assert.equal((await api.availability('portuguese1',monday,7)).length,50);
});
test('20 contenders, one slot. Retry, teacher independence and student collision',async()=>{
  const {api,order}=await setup();
  const ids=await Promise.all(Array.from({length:20},(_,i)=>api.enrol({...details,email:i+'@example.invalid'})));
  const results=await Promise.allSettled(ids.map(s=>order({},s)));
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  const won=results.find(r=>r.value).value;
  assert.equal((await order({},won.student)).id,won.id);
  await assert.rejects(order({start:start+hour},won.student));
  await assert.rejects(order({key:'other',teacher:'english1'},won.student));
  await order({teacher:'english1'});
  await assert.rejects(api.block('ashlyn',start,start+hour));
});
test('expiry releases the slot and quarantines late payments',async()=>{
  const {api,order,at,clock,sid}=await setup();
  const o=await order();await api.bind(o.id,'cs_test_1');
  const p={id:o.id,event:'late',total:2500,currency:'usd',session:'cs_test_1',status:'paid'};
  await assert.rejects(api.settle({...p,currency:'brl'}));
  await api.settle({...p,status:'pending',event:'pending'});
  assert.equal((await api.campus(sid)).lessons.length,0);
  at(clock()+hour);
  await order({key:'other'});
  assert.equal((await api.settle(p)).state,'review');
  assert.equal((await api.campus(sid)).receipts.length,0);
});
test('failed payment and abandoned checkout expiration queue one safe bilingual outbox message each',async()=>{
  const {api,db,order,at,clock,flush,inbox}=await setup();
  const failed=await order({key:'failed'});
  await api.bind(failed.id,'cs_test_failed');
  const failure={id:failed.id,event:'evt_failed',session:'cs_test_failed',total:failed.price.total,currency:'usd',status:'failed'};
  await api.settle(failure);await api.settle(failure);
  await api.settle({...failure,event:'evt_failed_retry'});
  const failedJobs=await db.run(tx=>tx.list('jobs').filter(j=>j.type==='payment-failed'&&j.ref===failed.id));
  assert.equal(failedJobs.length,1);

  const english=await api.enrol({...details,name:'English student',email:'english@example.invalid',locale:'en'});
  const abandoned=await order({key:'abandoned'},english);
  await api.bind(abandoned.id,'cs_test_abandoned');
  await api.settle({id:abandoned.id,event:'evt_pending',session:'cs_test_abandoned',total:abandoned.price.total,currency:'usd',status:'pending'});
  at(abandoned.until+1);
  await api.catalogue();await api.catalogue();
  const expiredJobs=await db.run(tx=>tx.list('jobs').filter(j=>j.type==='checkout-expired'&&j.ref===abandoned.id));
  assert.equal(expiredJobs.length,1);
  await flush();
  assert.equal(inbox.length,2);
  assert.equal(inbox.find(m=>m.key==='payment-failed/'+failed.id)?.subject,'O pagamento não foi concluído');
  const expiredMail=inbox.find(m=>m.key==='checkout-expired/'+abandoned.id);
  assert.equal(expiredMail?.subject,'Your temporary lesson hold expired');
  assert.match(expiredMail.text,/lesson was not booked/);
  for(const message of inbox){
    assert.equal(message.attachments.length,0);
    assert.match(message.text,/availability/);
    assert.doesNotMatch(message.text,/checkout\.stripe\.com|stripe\.com/i);
  }
});
test('invitation, reminder times, moved calendar, cancelled links and refund',async()=>{
  const {api,order,at,sid,pay,flush,inbox}=await setup();
  const o=await order();await pay(o);await flush();
  assert.equal(inbox.length,1);
  assert.match(inbox[0].html,/&lt;student&gt;/);
  assert.match(inbox[0].attachments[0].content,/DTSTART:20300109T100000Z/);
  assert.match(inbox[0].attachments[1].content,/25.00/);
  const pass=inbox[0].text.split('#').pop();
  assert.equal((await api.join(pass)).room,null);
  await api.move(sid,o.id,start+hour,0);
  await assert.rejects(api.join(pass));
  await flush();assert.match(inbox[1].attachments[0].content,/SEQUENCE:1/);
  at(start-24*hour);await flush();assert.equal(inbox.length,2);
  at(start-23*hour);await flush();assert.equal(inbox.length,3);
  await api.cancel(sid,o.id,1);
  await api.resolveRefund(o.id,'test-refund');
  at(start+hour);await flush();assert.equal(inbox.length,5);
  assert.match(inbox[3].attachments[0].content,/METHOD:CANCEL/);
});
test('only enrolled actors and one invitation can enter at the correct time',async()=>{
  const {api,order,at,sid,pay,flush,inbox}=await setup();
  const o=await order();await pay(o);await flush();
  const pass=inbox[0].text.split('#').pop();
  for(const minutes of [1440,60,10]){at(start-minutes*60000);await flush();await flush()}
  assert.equal(inbox.length,4);
  await assert.rejects(api.access('english1',o.id));
  await assert.rejects(api.join('wrong'));
  assert.equal((await api.access('ashlyn',o.id)).moderator,true);
  assert.equal((await api.access(sid,o.id)).room,(await api.join(pass)).room);
  at(start+hour);await assert.rejects(api.join(pass));
});
test('packages are independent of reports and private notes stay private',async()=>{
  const {api,order,pay,at,sid}=await setup();
  const o=await order();await pay(o);
  const pack={key:'pack',start:null,count:10};
  await assert.rejects(order(pack));
  const report={attendance:'completed',result:'continue',notes:'PRIVATE',feedback:'Great'};
  await assert.rejects(api.report('ashlyn',o.id,report));
  at(start+hour);
  assert.equal((await api.offer(sid,'ashlyn')).prices.length,5);
  await assert.rejects(api.report('english1',o.id,report));
  await api.report('ashlyn',o.id,report);
  await api.share('ashlyn',o.id,'Vocabulary','Notes');
  assert.equal((await api.campus(sid)).documents.length,1);
  assert.doesNotMatch(JSON.stringify(await api.campus(sid)),/PRIVATE/);
  assert.equal((await api.campus(await api.enrol(details))).documents.length,0);
  assert.equal((await api.offer(sid,'english1')).prices.length,1);
  assert.deepEqual((await api.offer(sid,'ashlyn')).prices.map(p=>p.total),[2500,12500,25000,37500,50000]);
  await pay(await order(pack));
  const lesson=await order({key:'redeem',start:start+48*hour,credit:true});
  assert.equal((await api.offer(sid,'ashlyn')).available,9);
  await api.cancel(sid,lesson.id,0);
  await assert.rejects(api.cancel(sid,lesson.id,0));
  assert.equal((await api.offer(sid,'ashlyn')).available,10);
});
test('newsletter double opt-in and suppression, worker retries',async()=>{
  const {api,db,sid,flush,clock,at,inbox}=await setup();
  await api.subscribe(sid,['english'],'v1');
  assert.deepEqual(await api.audience('english'),[]);
  await deliver(db,clock,async()=>false,'https://school.invalid');
  await flush();assert.equal(inbox.length,0);
  at(clock()+120000);await flush();
  const code=inbox[0].text.split('#').pop();
  await api.confirm(code);await assert.rejects(api.confirm(code));
  assert.deepEqual(await api.audience('english'),[details.email]);
  assert.deepEqual(await api.audience('offers'),[]);
  await api.unsubscribe(sid);
  assert.deepEqual(await api.audience('english'),[]);
});
test('Stripe contract double checks retrieved capture, signature, mode and replay',async()=>{
  const {api,order,sid}=await setup();
  const o=await order();
  let session;
  class FakeStripe{
    checkout={sessions:{
      create:async data=>session={...data,id:'cs_test_school',url:'https://checkout.stripe.com/test',status:'open',livemode:false,amount_total:2500,currency:'usd'},
      retrieve:async()=>session
    }};
    webhooks={constructEventAsync:async(raw,sig)=>{
      if(sig!=='fixture')throw Error('Signature');
      return {id:'test',type:'checkout.session.completed',livemode:false,data:{object:session}};
    }};
  }
  assert.throws(()=>stripeTest(FakeStripe,api,'sk_live_','whsec_test','https://school.invalid'));
  const client=stripeTest(FakeStripe,api,'sk_test_fixture','whsec_test','https://school.invalid');
  await client.open(o);await assert.rejects(client.webhook('','bad'));
  session.status='complete';session.payment_status='paid';
  await assert.rejects(client.webhook('','fixture'));
  session.payment_intent={metadata:session.metadata,status:'succeeded',amount_received:2500,
    latest_charge:{paid:true,livemode:false,currency:'usd',amount_captured:2500,amount_refunded:0}};
  await client.webhook('','fixture');await client.webhook('','fixture');
  assert.equal((await api.campus(sid)).receipts.length,1);
});

import {campusAccess,supabaseIdentity} from './campus.mjs';
test('verified Campus claim is paid, email-bound, single-use and private across roles',async()=>{
  const {api,db,clock,sid,order,pay}=await setup();
  const other=await api.enrol({...details,email:'other@example.invalid'});
  const o=await order(),second=await order({start:start+hour},other);
  const identify=async sub=>({subject:sub,email:sub==='other'?'other@example.invalid':details.email});
  const {issue,handle}=campusAccess(db,api,identify,clock);
  await assert.rejects(issue(o.id));
  await pay(o);await pay(second);
  const first=await issue(o.id);
  const claim={action:'claim',code:first.token};
  await assert.rejects(handle('other',claim));
  await assert.rejects(handle('alex',{action:'campus',student:sid}));
  await handle('alex',claim);
  await assert.rejects(handle('alex',claim));
  await handle('other',{action:'claim',code:(await issue(second.id)).token});
  await assert.rejects(handle('other',{action:'receipt',id:o.id}));
  await assert.rejects(handle('other',{action:'access',id:o.id}));
  await assert.rejects(handle('alex',{action:'diary',teacher:'ashlyn'}));
  const receipt=await handle('alex',{action:'receipt',id:o.id});
  assert.equal(receipt.subarray(0,5).toString(),'%PDF-');
  assert.equal((await handle('alex',{action:'campus',student:other})).lessons[0].student,sid);
  const staff={id:'staff',actor:'ashlyn',role:'teacher',active:true,email:details.email};
  await db.run(tx=>tx.put('identities',staff));
  assert.equal((await handle('staff',{action:'diary'})).length,2);
  await db.run(tx=>tx.put('identities',{...staff,active:false}));
  await assert.rejects(handle('staff',{action:'diary'}));
});
test('expired claims fail, verified Supabase identity ignores user-supplied role',async()=>{
  const {api,db,clock,at,order,pay}=await setup();
  const o=await order();await pay(o);
  let confirmed=false;
  const identity=supabaseIdentity('https://example.supabase.co','sb_publishable_test',async(url,opts)=>{
    assert.equal(url.pathname,'/auth/v1/user');assert.equal(opts.headers.authorization,'Bearer test');
    return Response.json({id:'alex',email:details.email,email_confirmed_at:confirmed?'2030-01-01':null,user_metadata:{role:'teacher'}});
  });
  await assert.rejects(identity('Bearer test'));confirmed=true;
  assert.deepEqual(await identity('Bearer test'),{subject:'alex',email:details.email});
  const {issue,handle}=campusAccess(db,api,identity,clock);
  const claim=await issue(o.id);at(clock()+hour);
  await assert.rejects(handle('Bearer test',{action:'claim',code:claim.token}));
});
import {learning,ollama} from './learning.mjs';
test('optional local drafts use only selected shared material and honour withdrawal during generation',async()=>{
  const {api,db,clock,sid,order,pay,at}=await setup();
  const o=await order();await pay(o);at(start+hour);
  await api.report('ashlyn',o.id,{attendance:'completed',result:'continue',notes:'PRIVATE',feedback:'Well done'});
  await api.share('ashlyn',o.id,'Words','shared text');
  const doc=(await api.campus(sid)).documents[0];
  const {allow,draft}=learning(db,clock);
  const model=ollama('local',async(url,options)=>{
    assert.match(url,/^http:\/\/127\.0\.0\.1:/);
    assert.doesNotMatch(options.body,/PRIVATE/);
    assert.equal(JSON.parse(options.body).messages[1].content,'shared text');
    return Response.json({message:{content:'draft only'}});
  });
  await assert.rejects(draft('ashlyn',o.id,doc.id,model));
  await allow(sid,o.id,true);
  await assert.rejects(draft('english1',o.id,doc.id,model));
  assert.equal(await draft('ashlyn',o.id,doc.id,model),'draft only');
  assert.doesNotMatch(JSON.stringify(await api.campus(sid)),/draft only/);
  await assert.rejects(draft('ashlyn',o.id,doc.id,async()=>{await allow(sid,o.id,false);return 'withdrawn'}));
});
import {checkout} from './checkout.mjs';
test('protected guest checkout retries and browser input never override the server price',async()=>{
  const {api,db}=await setup();
  const record={accepted:true,intent:'lesson',contact:details,submission:'fixture',teacher:'ashlyn',programme:'ielts',start,price:1,count:20};
  const opened=new Set();
  const c=checkout(api,null,{open:async o=>{
    assert.equal(o.price.total,2500);
    opened.add(o.id);
    await api.bind(o.id,'cs_test_'+o.id);
    return 'https://checkout.stripe.com/test';
  }},async proof=>proof==='fixture'?record:null);
  await assert.rejects(c.guest('wrong'));
  for(const r of await Promise.all([c.guest('fixture'),c.guest('fixture')]))assert.equal(r.state,'held');
  assert.equal(opened.size,1);
  assert.equal(await db.run(tx=>tx.list('students').length),2);
  assert.equal((await api.diary('ashlyn')).length,0);
  record.start+=hour;
  await assert.rejects(c.guest('fixture'));
});

// Deterministic pilot model only. No Stripe calls, mail delivery or real bookings.
for (const [teacher,programme] of [['ashlyn','ielts'],['portuguese1','celpe']])
  test('repeat purchase and continued learning with reschedule and one credit restore · '+programme,async()=>{
    const {api,pay,order,at,sid}=await setup();
    const entry={teacher,programme};
    const first=await order(entry);
    await pay(first);
    const finish=async (lesson,number)=>{
      at(lesson.start);
      const student=await api.access(sid,lesson.id),tutor=await api.access(teacher,lesson.id);
      assert.ok(student.room && student.room===tutor.room && !student.moderator && tutor.moderator);
      await api.share(teacher,lesson.id,'Practice '+number,'Example material');
      at(lesson.start+hour);
      await api.report(teacher,lesson.id,{attendance:'completed',result:'continue',notes:'private-'+number,feedback:'Shared '+number});
      await assert.rejects(api.access(sid,lesson.id));
    };
    await finish(first,1);
    for (let n=1;n<=2;n++) {
      const pack=await order({...entry,key:'package'+n,count:5,start:null});
      const payment=await pay(pack);
      await api.settle({...payment,event:'evt_replay_'+n});
      assert.equal((await api.offer(sid,teacher)).available,(n-1)*4+5);
      const slot=start+(n===1?48:120)*hour;
      const book={...entry,key:'lesson'+n,start:slot,credit:true};
      const booked=await order(book);
      assert.equal((await order(book)).id,booked.id);
      assert.equal((await api.offer(sid,teacher)).available,n*4);
      if(n===1){
        await api.move(sid,booked.id,slot+hour,0);
        await assert.rejects(api.cancel(sid,booked.id,0));
        await api.cancel(sid,booked.id,1);
        await assert.rejects(api.cancel(sid,booked.id,1));
        assert.equal((await api.offer(sid,teacher)).available,5);
        await finish(await order({...book,key:'replacement'}),n+1);
      } else await finish(booked,n+1);
      assert.equal((await api.offer(sid,teacher)).available,n*4);
    }
    const campus=await api.campus(sid);
    assert.equal(campus.lessons.filter(l=>l.state==='completed').length,3);
    assert.equal(campus.documents.length,3);
    assert.equal(campus.receipts.length,3);
    assert.doesNotMatch(JSON.stringify(campus),/private-/);
    assert.equal((await api.offer(sid,teacher==='ashlyn'?'portuguese1':'ashlyn')).available,0);
  });
