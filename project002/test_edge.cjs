// Node 24+. Run against the HQ checkout, with no Deno credentials or real network.
const {stripTypeScriptTypes}=require('node:module');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {execFileSync}=require('node:child_process');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const hq=process.argv[2];
const origin='https://ash-tra.com';
const endpoint='https://girhytnjqizlklfpynkk.supabase.co';
const secret='x'.repeat(36);
const env={SUPABASE_URL:endpoint,TURNSTILE_SECRET_KEY:'dummy',ASHTRA_SUPABASE_SECRET_KEY:'dummy',
  ASHTRA_AUTOMATION_TOKEN:secret,RESEND_API_KEY:'dummy',ASHTRA_RESEND_FROM:'test@example.org'};
const read=p=>readFileSync(p,'utf8');
function edge(name,fetch){
  let handle;
  const Deno={env:{get:key=>env[key]},serve:fn=>{handle=fn;}};
  const src=read(join(hq,'integrations/ashtra/supabase/functions',name,'index.ts'));
  vm.runInNewContext(stripTypeScriptTypes(src),{Deno,fetch,URL,Response,URLSearchParams,AbortSignal,crypto,TextEncoder});
  return handle;
}
const post=(url,body,authorization='')=>new Request(url,{method:'POST',
  headers:{Origin:origin,'Content-Type':'application/json',Authorization:authorization},body:JSON.stringify(body)});
async function run(){
  let lead,proof=true,storage=true;
  const intake=edge('intake',async(url,opts)=>{
    if(String(url)==='https://challenges.cloudflare.com/turnstile/v0/siteverify')
      return Response.json({success:proof,hostname:'ash-tra.com'});
    assert.ok(String(url).startsWith(endpoint+'/rest/v1/ashtra_leads?'));
    lead={...JSON.parse(opts.body),id:crypto.randomUUID(),status:'new'};
    return new Response('',{status:storage?201:503});
  });
  const submit=vm.runInNewContext(read(join(__dirname,'intake.js'))+'\nsubmitToSchool',{
    AbortSignal,fetch:(url,opts)=>intake(new Request(url,{...opts,headers:{...opts.headers,Origin:origin}}))
  });
  const fixtures=[];
  for(const school of ['english','portuguese'])for(const locale of ['en','pt-BR'])
    for(const intent of ['contact','application','consultation','quote','lesson','interest','support']){
      const data={intent,locale,service:'help',documents:'unsure',name:'Example Student',email:'alex@example.org',
        privacy:true,accurate:intent==='application',goal:'Test inquiry',id:crypto.randomUUID()};
      assert.equal(await submit(school,data,'test-proof-token'),202);
      assert.equal(lead.external_submission_id,data.id);
      assert.equal(lead.consent_marketing,false);
      fixtures.push(lead);
      proof=false;
      assert.equal(await submit(school,data,'test-proof-token'),403);
      proof=true;storage=false;
      await assert.rejects(submit(school,data,'test-proof-token'));
      storage=true;
    }
  const drafts=JSON.parse(execFileSync('python3',['-c',
    'import json,sys,hq_drafts as h;print(json.dumps([h.drafts(x) for x in json.load(sys.stdin)]))'],
    {cwd:__dirname,input:JSON.stringify(fixtures)}));
  let row,providerOK=true,sent=0;
  const sender=edge('send-approved-email',async(url,opts)=>{
    if(url==='https://api.resend.com/emails'){
      const body=JSON.parse(opts.body);
      assert.equal(body.to[0],row.recipient);
      assert.equal(body.text,row.payload.text);
      assert.equal(opts.headers['Idempotency-Key'],'ashtra-message-'+row.id);
      sent++;
      return Response.json({id:'example'},{status:providerOK?200:503});
    }
    assert.ok(url.startsWith(endpoint+'/rest/v1/ashtra_messages?id=eq.'+row.id));
    if(opts.method!=='PATCH')return Response.json([row]);
    if(!url.includes('status=eq.'+row.status))return Response.json([]);
    Object.assign(row,JSON.parse(opts.body));
    return Response.json([{id:row.id}]);
  });
  const send=async(token=secret)=>(await sender(post(endpoint,{message_id:row.id},'Bearer '+token))).status;
  for(row of drafts.flat()){
    assert.equal(await send('invalid'),401);
    assert.equal(await send(),409);
    Object.assign(row,{status:'approved',approved_at:new Date().toISOString(),approved_by:'test'});
    assert.equal(await send(),200);
    assert.equal(row.status,'sent');
    assert.equal(await send(),409);
  }
  assert.equal(sent,56);
  row={...drafts[0][0],status:'approved'};
  providerOK=false;
  assert.equal(await send(),503);
  assert.equal(row.status,'failed');
  assert.equal(await send(),409);
  console.log('28 intake variants and 56 approved delivery contracts passed with intercepted providers.');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
