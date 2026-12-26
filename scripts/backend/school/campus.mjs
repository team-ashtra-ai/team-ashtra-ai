// Staging boundary for verified Campus users. Only trusted services can grant a staff role.
// The browser never supplies the actor, an auth subject or an account ID.
import {randomBytes,createHash} from 'node:crypto';
import {learning} from './learning.mjs';
import {pdf} from './receipt.mjs';
const digest=value=>createHash('sha256').update(String(value)).digest('hex');
const deny=()=>{throw Error('Access denied')};
export function supabaseIdentity(project,publishable,request=fetch){
  const endpoint=new URL('/auth/v1/user',project);
  if(endpoint.protocol!=='https:'||!endpoint.hostname.endsWith('.supabase.co')||!publishable.startsWith('sb_publishable_'))deny();
  return async authorization=>{
    if(!/^Bearer [^\s]+$/.test(authorization))deny();
    const response=await request(endpoint,{redirect:'error',signal:AbortSignal.timeout(8000),
      headers:{authorization,apikey:publishable}});
    if(!response.ok)deny();
    const user=await response.json();
    if(!user.id||!user.email_confirmed_at||!user.email||user.is_anonymous)deny();
    return {subject:user.id,email:user.email.toLowerCase()};
  };
}
export function campusAccess(db,api,identify,clock=Date.now,model){
  const summaries=learning(db,clock);
  // Called by the protected school workflow. Deliver the claim through approved mail
  // to the booking address, never in a public response or to the classroom guest.
  async function issue(order){
    return db.run(tx=>{
      const o=tx.get('orders',order);
      if(o?.state!=='paid')deny();
      const s=tx.get('students',o.student);
      if(s.subject)deny();
      for(const c of tx.list('claims').filter(c=>c.student===s.id&&c.active))tx.put('claims',{...c,active:false});
      const token=randomBytes(32).toString('base64url');
      tx.put('claims',{id:digest(token),active:true,order,student:s.id,expires:clock()+30*60000});
      return {to:s.email,token};
    });
  }
  async function handle(authorization,input){
    const u=await identify(authorization);
    if(!u?.subject||!u.email)deny();
    if(input.action==='claim')return db.run(tx=>{
      const claim=tx.get('claims',digest(input.code));
      if(!claim?.active||claim.expires<=clock()||tx.get('orders',claim.order)?.state!=='paid')deny();
      const s=tx.get('students',claim.student);
      if(!s||s.subject||s.email!==u.email||tx.get('identities',u.subject)||
        tx.list('students').some(x=>x.email===s.email&&x.subject))deny();
      tx.put('claims',{...claim,active:false});
      tx.put('students',{...s,subject:u.subject});
      tx.put('identities',{id:u.subject,role:'student',actor:s.id,email:u.email,active:true});
      return {linked:true};
    });
    const {actor,role}=await db.run(tx=>{
      const x=tx.get('identities',u.subject);
      if(!x?.active||x.email!==u.email)deny();
      if(x.role==='student'&&tx.get('students',x.actor)?.subject!==u.subject)deny();
      if(x.role==='teacher'&&!tx.get('teachers',x.actor)?.active)deny();
      if(!['teacher','student'].includes(x.role))deny();
      return x;
    });
    const {id,action,start,version}=input;
    if(action==='access')return api.access(actor,id);
    if(action==='move')return api.move(actor,id,start,version);
    if(action==='cancel')return api.cancel(actor,id,version);
    if(role==='teacher'){
      if(action==='draft'&&model)return summaries.draft(actor,id,input.document,model);
      if(action==='diary')return api.diary(actor);
      if(action==='report')return api.report(actor,id,input);
      if(action==='share')return api.share(actor,id,input.title,input.body);
      if(action==='block')return api.block(actor,start,input.end);
      deny();
    }
    switch(action){
      case 'summary-permission':return summaries.allow(actor,id,input.allowed);
      case 'campus':return api.campus(actor);
      case 'receipt':{
        const own=(await api.campus(actor)).receipts.find(r=>r.id===id);
        if(!own)deny();
        return pdf(own);
      }
      case 'offer':return api.offer(actor,input.teacher);
      case 'checkout':return api.checkout(actor,input);
      case 'subscribe':return api.subscribe(actor,input.topics,'school-news-v1');
      case 'unsubscribe':return api.unsubscribe(actor);
      default:deny();
    }
  }
  return {issue,handle};
}
