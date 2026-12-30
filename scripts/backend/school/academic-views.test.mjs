import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Exercise the private IIFE's actual render functions without exposing them on window.
const source=readFileSync(new URL('../../../assets/js/site.js',import.meta.url),'utf8');
function between(start,end) {
  const from=source.indexOf(start,source.indexOf('function runCampus('));
  const to=source.indexOf(end,from);
  assert.ok(from>=0 && to>from);
  return source.slice(from,to);
}
const renderer=[
  between('const dt =','const entry ='),
  between('function coursePane()', 'function translate()'),
  between('const field =','function admissions()'),
  between('function course(c)','const billingPath ='),
  'const tab=coursePane(); course(c)',
].join('\n');
const course={name:'Example',status:'active',minutes:120,id:'one',
  lessons:[{start:'2026-12-01T11:00Z',end:'2026-12-01T12:00Z',title:'Speaking',attended:45}],
  tasks:[{id:'work',prompt:'<practice>',due:'2026-12-02'},{id:'sent',prompt:'Essay',answer:'A draft'},
    {prompt:'Second essay',answer:'Draft two',feedback:'Good example'}],
  documents:[{kind:'contract',status:'issued'},{kind:'certificate',status:'draft'}]};
for(const pt of [false,true])test('academic destinations and visibility in '+(pt?'pt-BR':'en'),()=>{
  function render(route,staff=false,query=''){
    const location=new URL('https://ash-tra.com/portal/'+route+'/'+query);
    return runInNewContext(renderer,{
      c:course,pt,record:{staff},t:(en,br)=>pt?br:en,location,URL,
      requestedView:'schedule',initialPane:()=> 'schedule',

    });
  }
  assert.match(render('courses'),/data-academic="tasks"/);
  assert.match(render('assignments'),/data-action="submit"/);
  assert.doesNotMatch(render('assignments'),/<practice>|data-action="feedback"/);
  assert.match(render('assignments',true),/data-action="assign"/);
  assert.match(render('assessments'),/Good example/);
  assert.doesNotMatch(render('assessments'),/data-action="submit"|data-action="feedback"/);
  assert.match(render('assessments',true),/data-action="feedback"/);
  assert.match(render('attendance'),/75.0%/);
  assert.doesNotMatch(render('certificates'),/lr-document|data-action="document"/);
  assert.match(render('certificates',true),/lr-document/);
  assert.match(render('documents'),/lr-document/);
  assert.doesNotMatch(render('documents'),/draft|Rascunho/);
});
