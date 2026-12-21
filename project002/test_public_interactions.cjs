// Test isolated browser interactions with no outbound requests or student data.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const read = f => fs.readFileSync(f,'utf8');
const school = read('project002/page-tools.js');
const lab = async (task, input, rate) => {
  const output = {};
  const rateNode = {};
  const link = {href:'https://ash-tra.com/portuguese/contact/?intent=lesson&focus=CELPE-Bras'};
  const root = {dataset:{task,rateSource:'/assets/data/pricing.json'}, querySelector:q=>q==='input'?input:q==='output'?output:q==='select'?{value:'english'}:{value:'09:00'}};
  vm.runInNewContext(school.slice(school.indexOf("  for(const lab of all('[data-task]')"),school.lastIndexOf('})();')) ,{
    all:q=>q==='.planner'?[link]:q==='[data-hourly-rate]'?[rateNode]:[root],
    document:{documentElement:{lang:'en',dataset:{school:'english'}}},t:s=>s,URL,Intl,
    fetch:async (url,options)=>{
      assert.equal(url,'/assets/data/pricing.json');
      assert.equal(options.credentials,'same-origin');
      return {ok:true,json:async()=>({currency:'USD',hourlyRate:Number(rate),lessonMinutes:60})};
    }
  });
  if(task==='date')root.oninput();
  if(task==='price')await new Promise(resolve=>setImmediate(resolve));
  return {output,link,rateNode};
};
;(async()=>{
const hours={value:'4',valueAsNumber:4,validity:{valid:true}};
const price25=await lab('price',hours,'25');
assert.equal(price25.rateNode.textContent,'US$25');
assert.equal(price25.output.textContent,'US$100');
const price31=await lab('price',hours,'31');
assert.equal(price31.rateNode.textContent,'US$31');
assert.equal(price31.output.textContent,'US$124');
const monday=await lab('date',{value:'2099-01-05'});
const query=new URL(monday.link.href).searchParams;
assert.equal(query.get('day'),'2099-01-05');
assert.equal(query.get('hour'),'09:00');
assert.equal(query.get('focus'),'CELPE-Bras');
assert.ok(!new URL((await lab('date',{value:'2099-01-04'})).link.href).searchParams.has('day'));
const script=read('project002/intake.js');
let calls=0;
const ctx={AbortSignal,fetch:async(url,request)=>{
  assert.equal(url,'https://girhytnjqizlklfpynkk.supabase.co/functions/v1/intake');
  const payload=JSON.parse(request.body);
  assert.equal(payload.fields.programme,'ashtra_portuguese/help');
  assert.equal(payload.fields.topic,'lesson');
  assert.equal(payload.fields['consent-marketing'],undefined);
  calls++;
  return {status:calls===1?503:202,json:async()=>({ok:true})};
}};
vm.runInNewContext(script,ctx);
  const data={intent:'lesson',service:'help',name:'Test Student',email:'student@example.invalid',goal:'CELPE-Bras',privacy:true};
  await assert.rejects(ctx.submitToSchool('portuguese',data,''));
  await assert.rejects(ctx.submitToSchool('portuguese',data,'test'));
  assert.equal(await ctx.submitToSchool('portuguese',data,'test'),202);
  console.log('Central rate loading, calculator, weekday selection, course context, verification and school receipts passed');
})();
