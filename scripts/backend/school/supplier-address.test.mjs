import test from 'node:test';
import assert from 'node:assert/strict';
import { supplierAddress,renderSupplier } from '../../../functions/_shared/supplier-address.mjs';
const env={ASHTRA_SUPPLIER_SERVICE_ADDRESS:'Example business address, Brazil'};
const primary='https://ash-tra.com';
test('supplier disclosure is scoped only to production bilingual legal terms',()=>{
  assert.equal(supplierAddress(new Request(primary+'/legal/terms/'),env),'Physical business address: '+env.ASHTRA_SUPPLIER_SERVICE_ADDRESS);
  assert.equal(supplierAddress(new Request(primary+'/pt-br/legal/terms'),env),'Endereço físico do prestador: '+env.ASHTRA_SUPPLIER_SERVICE_ADDRESS);
  for(const url of [primary+'/',primary+'/campus/',primary+'/legal/privacy/',primary+'/api/anything','https://preview.pages.dev/legal/terms/','http://ash-tra.com/legal/terms/'])
    assert.equal(supplierAddress(new Request(url),env),null);
  assert.equal(supplierAddress(new Request(primary+'/legal/terms/'),{}),null);
  assert.equal(supplierAddress(new Request(primary+'/legal/terms/'),{ASHTRA_SUPPLIER_SERVICE_ADDRESS:'bad\nline'}),null);
});
test('renderer inserts only escaped text into the supplier element and disables indexing/cache',async t=>{
  const before=globalThis.HTMLRewriter;t.after(()=>globalThis.HTMLRewriter=before);
  let text,selector,removed;
  globalThis.HTMLRewriter=class{
    on(sel,handler){selector=sel;handler.element({removeAttribute(x){removed=x},setInnerContent(value,options){assert.equal(options,undefined);text=value}});return this}
    transform(response){return response}
  };
  const output=await renderSupplier({request:new Request(primary+'/legal/terms/'),env,next:async()=>new Response('<p hidden id="supplier-service-address"></p>',{headers:{'content-type':'text/html'}})});
  assert.equal(selector,'#supplier-service-address');
  assert.equal(removed,'hidden');assert.equal(text,'Physical business address: '+env.ASHTRA_SUPPLIER_SERVICE_ADDRESS);
  assert.equal(output.headers.get('cache-control'),'private, no-store');assert.match(output.headers.get('x-robots-tag'),/noindex/);
});
