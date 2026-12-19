'use strict';
// Small instrumented controls exercise the shipped script. Browser checks are separate.
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const js = new vm.Script(readFileSync(join(__dirname, 'school.js'), 'utf8'));
const element = props => ({
  listeners: {}, addEventListener(name, handler) {this.listeners[name] = handler;},
  querySelector(selector) {return this[selector] ?? null;}, ...props
});
const storage = new Map();
function run(els, path, lang='en', school='portuguese', overrides={}) {
  const picker=element({pathname:'/pt-br/prices/'});
  const document=element({'#language':picker,documentElement:{lang,dataset:{school}},...els,
    createElement: tag => ({tag}),getElementById: id=>els['#'+id]});
  const window=element({});
  js.runInNewContext({document,window,URLSearchParams,location:new URL(path,'http://127.0.0.1'),
    sessionStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k),removeItem:k=>storage.delete(k)},
    setTimeout:fn=>fn(), ...overrides});
  return {picker,window};
}
function fees() {
  for (const lang of ['en','pt-BR']) for (const school of ['english','portuguese']) {
    const isPT=school==='portuguese';
    const input=element({validity:{valid:true}});
    Object.defineProperty(input,'valueAsNumber',{get(){return Number(input.value);}});
    const a={href:'/'+school+'/contact/?intent=quote'}, output={};
    const calc={dataset:{rate:25,week:isPT?15:1,fee:isPT?250:0},querySelector:s=>({a,input,output})[s]};
    const {picker}=run({'#calculator':calc},'?units=40',lang,school);
    for(let units=isPT?12:1;units<=(isPT?50:100);units++) {
      input.value=String(units);
      input.listeners.input();
      const amounts=output.textContent.match(/[\d,.]+/g).map(x=>Number(x.replace(/[.,]/g,'')));
      assert.deepEqual(amounts,isPT?[units*15,units*375,units*375+250]:[units,units*25]);
      assert.ok(a.href.endsWith('?intent=quote&units='+units));
      assert.ok(picker.href.endsWith('?units='+units));
    }
    input.validity.valid=false;
    input.listeners.input();
    assert.ok(!a.href.includes('units') && !output.textContent.includes('US$'));
  }
}
function serviceQuote() {
  const select=element({options:[{value:'academic-writing'}]});
  const input=element({validity:{valid:true},value:'5',valueAsNumber:5});
  const a={href:'/english/contact/?intent=quote'};
  const calc=element({dataset:{week:1,fee:0,rate:25},input,select,output:{},a});
  const {picker}=run({'#calculator':calc},'/english/pricing/?service=academic-writing','en','english');
  assert.ok(a.href.endsWith('?intent=quote&service=academic-writing&units=5'));
  assert.ok(picker.href.endsWith('?service=academic-writing&units=5'));
  select.value='';select.listeners.change();assert.ok(!a.href.includes('service='));
}
function timer() {
  let now=0, tick;
  const start={},reset={},select={value:'60'},output={};
  const timer=element({'[role=status]':{},'#start':start,'#reset':reset,select,output});
  run({'.timer':timer},'/english/resources/','en','english',{
    performance:{now:()=>now},setInterval:f=>{tick=f;return 1;},clearInterval:()=>{tick=null;}
  });
  assert.equal(output.textContent,'01:00');
  start.onclick(); now+=14500;tick();assert.equal(output.textContent,'00:46');
  start.onclick();assert.equal(tick,null);now+=50000;start.onclick();now+=46000;tick();
  assert.equal(output.textContent,'00:00');assert.equal(timer['[role=status]'].textContent,'Time is up.');assert.equal(tick,null);
  select.value='120';select.onchange();assert.equal(output.textContent,'02:00');
}
function formPage(lang,school,path,intent='contact',transport,overrides={}) {
  const dd=[];
  const dl={replaceChildren(){dd.length=0;},append(k,v){dd.push(v.textContent);}};
  const review=element({dl,hidden:true});
  const fields=['name','email','intent','goal','service','detail','privacy','accurate','window'];
  if(school==='portuguese')fields.push('documents');
  if(transport==='hq')fields.push('cf-turnstile-response');
  const elements=fields.map(name=>{
    const label={firstChild:{textContent:name}};
    const options=({intent:['contact','application','quote'],service:['help','ielts-speaking'],documents:['unsure','yes']})[name];
    return {name,value:options?.[0]??'',type:['privacy','accurate'].includes(name)?'checkbox':'text',
      parentNode:label,parentElement:label,labels:[label],checked:false,
      tagName:options?'SELECT':'INPUT',options:options?.map(value=>({value})),
      get selectedOptions(){return [{textContent:this.value}];}};
  });
  const get=elements.namedItem=n=>elements.find(x=>x.name===n);
  const status={};
  const form=element({dataset:{intent,transport},elements,reset(){this.listeners.reset();},'[role=status]':status,'[type=submit]':{disabled:true},
    '#draft-review':review,reportValidity:()=>get('privacy').checked &&
      (!get('accurate').required || get('accurate').checked)});
  const {picker}=run({form},path,lang,school,overrides);
  assert.equal(form['[type=submit]'].disabled,false);
  return {picker,get,form,status,dd,review,submit:()=>form.listeners.submit({preventDefault(){}})};
}
async function forms() {
  const attempts=[];
  const online=formPage('en','english','https://ash-tra.com/english/contact/','contact','hq',{
    crypto,submitToSchool:async(s,d,proof)=>{
      attempts.push(d.id);
      if(attempts.length===1)throw Error('lost response');
      return 202;
    }
  });
  online.get('privacy').checked=true;
  await online.submit();
  assert.equal(attempts.length,0);
  online.get('cf-turnstile-response').value='example';
  await online.submit();
  assert.match(online.status.textContent,/retry/);
  await online.submit();
  assert.equal(attempts.length,2);
  assert.equal(attempts[0],attempts[1]);
  assert.ok(online.status.textContent.includes(attempts[1]));
  const en=formPage('en','english','/english/contact/?service=ielts-speaking');
  assert.equal(en.get('detail').disabled,false);
  en.get('goal').value='<b>practice</b>';
  await en.submit();assert.equal(en.review.hidden,true);
  en.get('privacy').checked=true;
  await en.submit();
  assert.ok(en.dd.includes('<b>practice</b>') && en.status.textContent.includes('Nothing has been sent'));
  en.form.listeners.input();assert.equal(en.review.hidden,true);assert.equal(en.dd.length,0);
  en.picker.listeners.click({});
  assert.equal(storage.size,1);
  const other=formPage('pt-BR','portuguese','/pt-br/portuguese/contact/?intent=quote&units=40');
  assert.equal(other.get('goal').value,'Orçamento para 40 semanas');
  const pt=formPage('pt-BR','english','/pt-br/english/contact/');
  assert.equal(pt.get('goal').value,'<b>practice</b>');
  assert.equal(pt.get('privacy').checked,false);assert.equal(storage.size,0);
  const apply=formPage('pt-BR','portuguese','/pt-br/apply/?intent=quote','application');
  apply.get('privacy').checked=true;
  await apply.submit();assert.equal(apply.review.hidden,true);
  apply.get('accurate').checked=true;
  await apply.submit();assert.match(apply.status.textContent,/Nada foi enviado/);
  apply.form.listeners.reset();assert.equal(apply.review.hidden,true);
}
function fragment() {
  const panel={open:false};
  let scrolled=false;
  run({'#week-25':{closest:()=>panel,scrollIntoView(){scrolled=true;}}},'/study/#week-25');
  assert.ok(panel.open && scrolled);
}
function reviews() {
  for (const lang of ['en','pt-BR']) {
    const input=element({value:'',focus(){this.focused=true;}});
    const select=element({value:''}), output={}, clear=element({}), more=element({});
    const topic=element({value:''});
    const controls=element({input,'#review-topic':topic,'#review-language':select,output,button:clear,hidden:true});
    const rows=Array.from({length:15},(_,i)=>element({
      dataset:{topics:i===13?'speaking':'writing'},
      bdi:{textContent:i===13?'Ana':'Jo'},
      blockquote:{lang:i===13?'pt':'en',textContent:i===13?'Ótima aula!':'Writing'},
      focus(){this.focused=true;},scrollIntoView(){this.scrolled=true;}
    }));
    run({'#review-filters':controls,'#more-reviews':more,
      querySelectorAll:selector=>selector==='#review-list figure'?rows:[]},'/english/reviews/',lang,'english');
    const visible=()=>rows.filter(row=>!row.hidden);
    assert.equal(controls.hidden,false);
    assert.equal(visible().length,12);
    assert.equal(more.hidden,false);
    more.listeners.click();
    assert.equal(visible().length,15);
    assert.ok(rows[12].focused && rows[12].scrolled && more.hidden);
    input.value='otima ANA';
    input.listeners.input();
    assert.deepEqual(visible(),[rows[13]]);
    assert.equal(output.textContent,lang==='en'?'1 review':'1 avaliação');
    select.value='en';
    select.listeners.change();
    assert.equal(visible().length,0);
    assert.ok(more.hidden);
    clear.listeners.click();
    assert.equal(visible().length,12);
    assert.ok(input.focused && !more.hidden);
    topic.value='speaking';
    topic.listeners.change();
    assert.deepEqual(visible(),[rows[13]]);
    clear.listeners.click();
    assert.equal(topic.value,'');
    select.value='pt';
    select.listeners.change();
    assert.deepEqual(visible(),[rows[13]]);
  }
}
(async()=>{fees();serviceQuote();timer();fragment();reviews();await forms();
  console.log('Passed 278 fee cases, invalid ranges, timer, week links, student review filters, draft review, language carry, consent and school isolation.');
})().catch(error=>{console.error(error);process.exitCode=1;});
