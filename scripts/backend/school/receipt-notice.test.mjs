import test from 'node:test';
import assert from 'node:assert/strict';
import {forDelivery} from '../../../supabase/functions/send-approved-email/template.mjs';
test('payment and refund emails distinguish Campus receipts from fiscal documents',()=>{
  for(const locale of ['en','pt-BR']) for(const school of ['english','portuguese']) {
    const p={locale,school,package_id:'TEST-001',quantity:5,cents:12500};
    const payment=forDelivery('package_payment',p);
    const refund=forDelivery('package_refund',{...p,cents:2500});
    for(const notice of [payment,refund])for(const content of [notice.text,notice.html]){
      assert.match(content,/Ashlyn A Merrigan Cursos/);
      assert.match(content,/46\.304\.161\/0001-70/);
      assert.match(content,/NFS-e/);
      assert.match(content,/TEST-001/);
      assert.match(content,/view=credits/);
    }
    assert.match(payment.text,/PDF/);
    assert.doesNotMatch(refund.text,/Credits added|Créditos adicionados|PDF/);
    assert.match(refund.text,/25[,.]00/);
  }
});
