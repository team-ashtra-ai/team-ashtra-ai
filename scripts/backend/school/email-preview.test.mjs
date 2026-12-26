import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createPreviewServer,renderPreview} from './email-preview.mjs';
import {mailTypes} from './delivery.mjs';

const subjects={
  invitation:['Your lesson is booked','Sua aula está marcada'],
  moved:['Your lesson time has changed','O horário da sua aula mudou'],
  cancelled:['Your lesson has been cancelled','Sua aula foi cancelada'],
  receipt:['Your lesson package is ready','Seu pacote de aulas está disponível'],
  reminder:['Your lesson starts soon','Sua aula começa em breve'],
  feedback:['Your lesson update is ready in Campus','Confira sua aula no Campus'],
  refunded:['Your refund has been processed','Seu reembolso foi processado'],
  'opt-in':['Confirm your email subscription','Confirme sua inscrição'],
  'payment-failed':['Payment wasn’t completed','O pagamento não foi concluído'],
  'checkout-expired':['Your temporary lesson hold expired','Sua reserva temporária expirou']
};

test('every school message renders in English and Brazilian Portuguese from synthetic fixtures',()=>{
  assert.deepEqual(mailTypes,Object.keys(subjects));
  for(const [index,type] of mailTypes.entries()){
    for(const [locale,subject] of [['en',subjects[type][0]],['pt-BR',subjects[type][1]]]){
      const message=renderPreview(type,locale);
      assert.equal(message.subject,subject,`${type} ${locale}`);
      assert.equal(message.to,'ana@example.invalid');
      assert.match(message.text,/ASH-TRA|Ana/);
      assert.match(message.html,/ASH-TRA/);
      assert.match(message.html,/Ana &lt;Example&gt;/);
      assert.doesNotMatch(message.html,/<script\b/i);
      assert.match(message.html,/example\.invalid/);
      assert.doesNotMatch(message.text,/checkout\.stripe\.com|stripe\.com/i);
      if(type==='payment-failed')assert.match(message.text,locale==='en'?/payment did not complete/:/pagamento não foi concluído/);
      if(type==='checkout-expired')assert.match(message.text,locale==='en'?/temporary hold ended/:/reserva temporária terminou/);
      if(type==='payment-failed'||type==='checkout-expired')assert.deepEqual(message.attachments,[]);
      if(type==='invitation'||type==='cancelled')assert.equal(message.attachments[0]?.name,'lesson.ics');
      if(type==='receipt')assert.equal(message.attachments[0]?.name,'receipt.txt');
    }
  }
});

test('preview server is loopback-only, read-only and serves the complete bilingual catalogue',async t=>{
  const server=createPreviewServer();
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const address=server.address();
  const base=`http://127.0.0.1:${address.port}`;
  const index=await fetch(base+'/');
  assert.equal(index.status,200);
  assert.equal(index.headers.get('content-security-policy')?.includes("default-src 'none'"),true);
  assert.equal((await index.text()).match(/<iframe\b/g)?.length,mailTypes.length*2);
  assert.equal((await fetch(base+'/email?type=invitation&locale=pt-BR')).status,200);
  assert.equal((await fetch(base+'/email?type=unknown&locale=en')).status,404);
  assert.equal((await fetch(base+'/email?type=receipt&locale=fr')).status,404);
  assert.equal((await fetch(base+'/',{method:'POST'})).status,405);
});
