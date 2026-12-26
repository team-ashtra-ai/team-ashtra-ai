// Staging service behind protected intake. No unauthenticated public write endpoint.
// The intake verifier supplies the immutable submission ID and canonical student data.
import {createHash} from 'node:crypto';
const key=s=>createHash('sha256').update(s).digest('hex');
export function checkout(api,campus,stripe,verifiedIntake){
  async function guest(proof){
    const receipt=await verifiedIntake(proof);
    if(!receipt?.accepted||receipt.intent!=='lesson'||!receipt.submission||!receipt.contact)throw Error('Protected intake required');
    const {teacher,programme,start,submission,contact}=receipt;
    const id=key('lesson/'+submission);
    const fingerprint=key(JSON.stringify([contact.email,teacher,programme,start]));
    // The same protected submission reuses its guest, never an email match.
    const student=await api.enrol(contact,{id,fingerprint});
    const order=await api.checkout(student,{teacher,programme,start,count:1,key:id});
    return open(order);
  }
  async function open(order){
    if(order.state!=='held')return {state:order.state};
    return {state:'held',url:await stripe.open(order)};
  }
  return {
    guest,
    member:async(authorization,selection)=>open(await campus.handle(authorization,{...selection,action:'checkout'})),
    webhook:async(raw,signature)=>{
      const saved=await stripe.webhook(raw,signature);
      return {handled:!!saved};
    }
  };
}
