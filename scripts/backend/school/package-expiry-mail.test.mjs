import test from 'node:test';
import assert from 'node:assert/strict';
import { forDelivery, sample } from '../../../supabase/functions/send-approved-email/template.mjs';
import { canDeliverMessage } from '../../../supabase/functions/send-approved-email/policy.mjs';

for (const locale of ['en','pt-BR']) test('expiry notice renders in '+locale+' and refuses sandbox sends',()=>{
  const payload={locale,school:'english',test_only:false,package_id:'DEMO',remaining_credits:3,expires_at:'2035-05-15T15:00:00Z'};
  const mail=forDelivery('package_expiry',payload,'');
  assert.ok(mail.text.includes('DEMO'));
  assert.ok(mail.html.includes('DEMO'));
  assert.ok(sample('expiry',locale,'english').text);
  const row={status:'approved',approved_by:'test',approved_at:'2035-01-01',channel:'email',category:'transactional',template_key:'package_expiry',payload};
  assert.equal(canDeliverMessage(row),true);
  assert.equal(canDeliverMessage({...row,payload:{...payload,test_only:true}}),false);
  assert.throws(()=>forDelivery('package_expiry',{...payload,remaining_credits:0},''));
});
