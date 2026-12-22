// Node 24, stripe 23.4.0. Intercept every request before loading the SDK.
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import assert from 'node:assert/strict';
let handler,session,fail=false;
const config={ASHTRA_STRIPE_TEST_KEY:'sk_test_placeholder',ASHTRA_STRIPE_TEST_SIGNING_SECRET:'whsec_example',ASHTRA_SUPABASE_SECRET_KEY:'dummy'};
const id=crypto.randomUUID(),lead=crypto.randomUUID(),events=[];
globalThis.Deno={serve:f=>handler=f,env:{get:k=>config[k]}};
globalThis.fetch=async (url,opts)=>{
 const path=new URL(url);
 if(path.host==='api.stripe.com'){
   if(opts.method==='POST'){
     const fields=new URLSearchParams(opts.body);
     assert.equal(fields.get('line_items[0][price_data][unit_amount]'),'5000');
     assert.equal(fields.get('metadata[ashtra_trial]'),id);
   }
   return Response.json(session);
 }
 assert.equal(path.host,'girhytnjqizlklfpynkk.supabase.co');
 const body=JSON.parse(opts.body);
 if(path.pathname.endsWith('ashtra_billing')){
   assert.equal(opts.headers.Authorization,'Bearer dummy');
   assert.equal(body.p_id,id);
   return Response.json({trial:id,cents:5000});
 }
 assert.ok(path.pathname.endsWith('ashtra_stripe_event'));
 events.push(body);
 return Response.json('ok',{status:fail?503:200});
};
const {default:Stripe}=await import('stripe');
const source=stripTypeScriptTypes(readFileSync(new URL('index.ts',import.meta.url),'utf8').replace(/^import Stripe .*$/m,''));
new Function('Stripe',source)(Stripe);
const request=(obj,headers)=>handler(new Request('https://example.invalid',{method:'POST',body:JSON.stringify(obj),headers}));
const headers={Origin:'https://ash-tra.com',Authorization:'Bearer dummy'};
assert.equal((await request({},{})).status,403);
assert.equal((await request({},{'stripe-signature':'invalid'})).status,400);
session={id:'cs_test_fixture',metadata:{ashtra_trial:id},client_reference_id:id,amount_total:5000,currency:'usd',mode:'payment',status:'open',url:'https://checkout.stripe.com/example',livemode:false};
const input={lead,trial:id,cents:1};
assert.equal((await request(input,headers)).status,200);
assert.equal(events[0].p_total,5000);
const sdk=new Stripe(config.ASHTRA_STRIPE_TEST_KEY);
const event={id:'evt_fixture',type:'checkout.session.completed',livemode:false,data:{object:{id:session.id}}};
const signed=async()=>request(event,{'stripe-signature':sdk.webhooks.generateTestHeaderString({payload:JSON.stringify(event),secret:config.ASHTRA_STRIPE_TEST_SIGNING_SECRET})});
session.payment_status='paid';session.payment_intent={id:'pi_example',metadata:session.metadata,amount_received:5000,latest_charge:{paid:true,currency:'usd',livemode:false,amount_captured:5000,amount_refunded:0}};
assert.equal((await signed()).status,200);
assert.equal(events.at(-1).p_paid,5000);
session.payment_intent.latest_charge.amount_refunded=2000;
assert.equal((await signed()).status,200);
assert.equal(events.at(-1).p_refunded,2000);
session.amount_total=5;
assert.equal((await signed()).status,503);
event.livemode=true;
assert.equal((await (await signed()).json()).result,'ignored');
console.log('Stripe SDK offline checks passed');
config.ASHTRA_STRIPE_TEST_KEY='';
new Function('Stripe',source)(Stripe);
assert.equal((await request(input,headers)).status,503);
config.ASHTRA_STRIPE_TEST_KEY='sk_live_rejected_fixture';
new Function('Stripe',source)(Stripe);
assert.equal((await request(input,headers)).status,503);
console.log('Unconfigured and live credentials rejected');
