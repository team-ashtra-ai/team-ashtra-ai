// Inject the same Stripe SDK as stripe-test. This flow never consumes legacy trial events.
export function stripeTest(Stripe,api,secret,signing,origin){
  if(!/^sk_test_/.test(secret)||!/^whsec_/.test(signing)||new URL(origin).protocol!=='https:')throw Error('Test configuration required');
  const stripe=new Stripe(secret);
  const requireTest=s=>{
    if(!s.id.startsWith('cs_test_')||s.livemode!==false||s.mode!=='payment'||
      !s.metadata?.school_order||s.client_reference_id!==s.metadata.school_order||s.currency!=='usd')throw Error('Invalid session');
  };
  return {
    async open(o){
      if(o.state!=='held'||Date.now()>=o.until)throw Error('Expired order');
      const metadata={school_order:o.id};
      const s=await stripe.checkout.sessions.create({
        mode:'payment',allowed_payment_method_types:['card'],client_reference_id:o.id,
        metadata,payment_intent_data:{metadata},expires_at:Math.ceil(o.until/1000)+60,
        success_url:origin+'/campus/?checkout=returned',cancel_url:origin+'/book/',
        line_items:[{quantity:o.price.count,price_data:{currency:o.price.currency,unit_amount:o.price.unit,
          product_data:{name:'ASH-TRA · '+o.school+' · '+o.programme}}}]
      },{idempotencyKey:'school/'+o.id});
      requireTest(s);
      if(s.metadata.school_order!==o.id||s.amount_total!==o.price.total||s.status!=='open'||
        new URL(s.url).origin!=='https://checkout.stripe.com')throw Error('Invalid checkout');
      await api.bind(o.id,s.id);
      return s.url;
    },
    async webhook(raw,signature){
      const event=await stripe.webhooks.constructEventAsync(raw,signature,signing);
      if(event.livemode!==false||!['checkout.session.completed','checkout.session.expired',
        'checkout.session.async_payment_succeeded','checkout.session.async_payment_failed'].includes(event.type))return;
      const obj=event.data.object;
      if(!obj.metadata?.school_order)return;
      requireTest(obj);
      const s=await stripe.checkout.sessions.retrieve(obj.id,{expand:['payment_intent.latest_charge']});
      requireTest(s);
      if(s.id!==obj.id||s.metadata.school_order!==obj.metadata.school_order)throw Error('Session mismatch');
      let status=s.status==='expired'?'expired':event.type.endsWith('failed')?'failed':'pending';
      if(s.payment_status==='paid'){
        const pi=s.payment_intent,ch=pi?.latest_charge;
        if(s.status!=='complete'||pi?.status!=='succeeded'||pi?.metadata?.school_order!==s.metadata.school_order||
          pi.amount_received!==s.amount_total||!ch?.paid||ch.livemode!==false||ch.currency!==s.currency||
          ch.amount_captured!==s.amount_total||ch.amount_refunded!==0)throw Error('Verify charge');
        status='paid';
      }
      return api.settle({id:s.metadata.school_order,event:event.id,session:s.id,status,total:s.amount_total,currency:s.currency});
    }
  };
}
