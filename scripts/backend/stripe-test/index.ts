// Supabase Edge Function. Both branches authenticate independently.
// Accept only Stripe test credentials. No live-mode writes or email provider calls.
import Stripe from "npm:stripe@23.4.0";

const project="https://girhytnjqizlklfpynkk.supabase.co";
const origins=new Set(["https://ash-tra.com","https://www.ash-tra.com"]);
const identifier=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const apiSecret=Deno.env.get("ASHTRA_STRIPE_TEST_KEY")||"";
const signing=Deno.env.get("ASHTRA_STRIPE_TEST_SIGNING_SECRET")||"";
const dbSecret=Deno.env.get("ASHTRA_SUPABASE_SECRET_KEY")||"";
const publishable="sb_publishable_O7ivqw2NZAkH_tfFu-cq5g_g9cgFGB9";
const supported=new Set(["checkout.session.completed","checkout.session.expired",
 "checkout.session.async_payment_succeeded","checkout.session.async_payment_failed",
 "charge.refunded","refund.updated","payment_intent.payment_failed"]);

async function rpc(fn:string,body:object,user?:string){
  const headers:Record<string,string>={"Content-Type":"application/json",apikey:user?publishable:dbSecret};
  if(user)headers.Authorization=user;
  const reply=await fetch(project+"/rest/v1/rpc/"+fn,{method:"POST",headers,
    body:JSON.stringify(body),redirect:"error",signal:AbortSignal.timeout(10000)});
  if(!reply.ok)throw Error("database");
  return await reply.json();
}
async function save(session:Stripe.Checkout.Session,event:string,kind:string,paid=0,returned=0){
  const trial=session.metadata?.ashtra_trial;
  if(!trial||!identifier.test(trial)||session.livemode!==false||!session.id.startsWith("cs_test_")
    ||session.mode!=="payment"||session.client_reference_id!==trial||session.currency!=="usd")throw Error("checkout");
  const intent=typeof session.payment_intent==="string"?session.payment_intent:session.payment_intent?.id;
  return await rpc("ashtra_stripe_event",{p_trial:trial,p_event:event,p_kind:kind,p_session:session.id,
    p_intent:intent||null,p_currency:"usd",p_total:session.amount_total,p_paid:paid,p_refunded:returned});
}
async function receive(stripe:Stripe,event:Stripe.Event){
  if(event.livemode||!supported.has(event.type))return "ignored";
  const obj=event.data.object as {id:string;payment_intent?:string;metadata?:Record<string,string>};
  let id=obj.id;
  if(!event.type.startsWith("checkout.session.")){
    const intent=event.type.startsWith("payment_intent.")?obj.id:obj.payment_intent;
    if(!intent)return "ignored";
    const sessions=await stripe.checkout.sessions.list({payment_intent:intent,limit:1});
    if(!sessions.data.length)return "ignored";
    id=sessions.data[0].id;
  }
  if(!id.startsWith("cs_test_"))return "ignored";
  const session=await stripe.checkout.sessions.retrieve(id,{expand:["payment_intent.latest_charge"]});
  if(!session.metadata?.ashtra_trial)return "ignored";
  if(session.payment_status==="paid"){
    const pi=session.payment_intent as Stripe.PaymentIntent;
    const charge=pi.latest_charge as Stripe.Charge;
    if(!charge||charge.livemode!==false||!charge.paid||charge.currency!=="usd"||
      charge.amount_captured!==session.amount_total||pi.amount_received!==session.amount_total||
      pi.metadata.ashtra_trial!==session.metadata.ashtra_trial)throw Error("amount");
    return await save(session,event.id,charge.amount_refunded?"refund":"paid",charge.amount_captured,charge.amount_refunded);
  }
  if(session.status==="expired")return await save(session,event.id,"expired");
  if(event.type.endsWith("failed"))return await save(session,event.id,"failed");
  return "waiting";
}

Deno.serve(async(req:Request)=>{
  const origin=req.headers.get("origin")||"";
  const cors:Record<string,string>={"Cache-Control":"no-store","Vary":"Origin"};
  if(origins.has(origin)){
    cors["Access-Control-Allow-Origin"]=origin;
    cors["Access-Control-Allow-Headers"]="authorization, apikey, content-type, x-client-info";
    cors["Access-Control-Allow-Methods"]="POST, OPTIONS";
  }
  const answer=(status:number,body:object)=>Response.json(body,{status,headers:cors});
  if(req.method==="OPTIONS"&&origins.has(origin))return new Response(null,{status:204,headers:cors});
  if(req.method!=="POST")return answer(405,{ok:false});
  if(!apiSecret.startsWith("sk_test_")||!signing.startsWith("whsec_")||!dbSecret)return answer(503,{configured:false});
  const stripe=new Stripe(apiSecret,{httpClient:Stripe.createFetchHttpClient(),maxNetworkRetries:1,timeout:12000});
  const signature=req.headers.get("stripe-signature");
  if(signature){
    if(Number(req.headers.get("content-length"))>1000000)return answer(413,{ok:false});
    let event:Stripe.Event;
    try{
      event=await stripe.webhooks.constructEventAsync(await req.text(),signature,signing,300,Stripe.createSubtleCryptoProvider());
    }catch{return answer(400,{ok:false})}
    try{return answer(200,{result:await receive(stripe,event)})}
    catch{return answer(503,{ok:false})}
  }
  const bearer=req.headers.get("Authorization")||"";
  if(!origins.has(origin)||!/^Bearer \S+$/.test(bearer))return answer(403,{ok:false});
  try{
    const input=await req.json();
    if(!identifier.test(input.lead)||!identifier.test(input.trial))return answer(400,{ok:false});
    // Authenticated PostgREST executes auth.uid() and assignment checks under the caller's JWT.
    const due=await rpc("ashtra_billing",{p_lead:input.lead,p_action:"checkout",p_id:input.trial},bearer);
    if(!due||due.trial!==input.trial||!Number.isSafeInteger(due.cents)||due.cents<50)return answer(403,{ok:false});
    const metadata={ashtra_trial:due.trial};
    const base="https://ash-tra.com/campus/";
    const session=due.session?await stripe.checkout.sessions.retrieve(due.session):
      await stripe.checkout.sessions.create({mode:"payment",payment_method_types:["card"],
        client_reference_id:due.trial,metadata,payment_intent_data:{metadata},
        success_url:base+"?checkout=returned",cancel_url:base+"?checkout=cancelled",
        line_items:[{quantity:1,price_data:{currency:"usd",unit_amount:due.cents,
         product_data:{name:"ASH-TRA · Test tuition instalment"}}}]},{idempotencyKey:"ashtra-trial-"+due.trial});
    if(session.metadata?.ashtra_trial!==due.trial||session.amount_total!==due.cents)return answer(409,{ok:false});
    if(session.status==="expired"){await save(session,"expired-"+session.id,"expired");return answer(409,{ok:false})}
    if(session.status!=="open"||!session.url||new URL(session.url).origin!=="https://checkout.stripe.com")return answer(409,{ok:false});
    await save(session,"linked-"+session.id,"linked");
    return answer(200,{url:session.url});
  }catch{return answer(503,{ok:false})}
});
