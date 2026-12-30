import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {workspaceViews,workspaceStart} from '../../../assets/js/school-desk.mjs';
import {filterTeachers,notifications,schoolSummary,launchCoverage} from '../../../assets/js/workspace-summary.mjs';
import {hqLanguageURL} from '../../../assets/js/private-navigation.mjs';
import {privateAssets,privateVersion,versionPage,versionSource} from '../../private-assets.mjs';

test('Directory combines school, timetable, status and accent-insensitive search',()=>{
  const ana={display_name:'Ana Sá',school:'portuguese',active:true,programmes:['celpe-bras']};
  const list=[ana,{display_name:'Sally',school:'english',active:false,weekly:[{}]}];
  assert.deepEqual(filterTeachers(list,'portuguese','missing','SA'),[ana]);
  assert.deepEqual(filterTeachers(list,'','active','celpe bras'),[ana]);
  assert.deepEqual(filterTeachers(list,'english','inactive','sal'),[list[1]]);
  assert.deepEqual(filterTeachers(list,'english','missing',''),[]);
});

test('Overview distinguishes missing counts, zero, closed tests and blocked classrooms',()=>{
  const s=schoolSummary({leads:0,unassigned:-1,packages:[{paymentReview:true},{paymentReview:true,test:true,testRefundClosed:true}],
    lessons:[{open:true,status:'confirmed',paymentReview:true},{open:true,status:'cancelled'}]});
  assert.equal(s.contacts,0);
  assert.equal(s.unlinked,null);
  assert.equal(s.review,null);
  assert.equal(s.payments,1);
  assert.equal(s.classrooms,0);
});

test('Notifications exclude unrelated lessons and unpublished learner feedback',()=>{
  const lesson={status:'confirmed',feedback:'private',homework:'draft',end:'2026-12-28T12:00Z'};
  const data={now:'2026-12-29T12:00Z',lessons:[{...lesson,own:true},{...lesson,published:true,teaching:true,answer:'done'},
    {...lesson,own:true,published:true,answer:'done'}]};
  assert.deepEqual(notifications({...data,role:'learner'}),[{name:'feedback',section:'progress',n:1}]);
  assert.deepEqual(notifications({...data,role:'staff'}).map(x=>x.name),['reports','submissions']);
});

test('Private links stay within permitted sections even without a course record',()=>{
  for(const role of ['learner','staff']) {
    const views=workspaceViews(role,false,false);
    assert.equal(workspaceStart(views,'/campus/','overview'),'lessons');
    assert.equal(workspaceStart(views,'/portal/messages/'),'settings');
    assert.equal(workspaceStart([...views,'office'],'/portal/messages/'),'office');
    assert.ok(views.includes('security'));
    assert.ok(!views.includes('insights'));
  }
});

test('Blocked storage leaves a usable temporary session and reports the fallback',async t=>{
  let warning;
  const fields={'remember-device':{checked:true},'device-label':{},desk:{prepend(el){warning=el;}}};
  const globals={document:{documentElement:{hasAttribute:()=>false,lang:'en'},getElementById:id=>fields[id],createElement:()=>({setAttribute(){}})},
    location:new URL('https://ash-tra.com/campus/'),localStorage:{getItem:()=>null,setItem(){throw Error('blocked');}}};
  for(const [key,value] of Object.entries(globals)){
    const old=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(()=>old?Object.defineProperty(globalThis,key,old):delete globalThis[key]);
  }
  const {persist}=await import('../../../assets/js/account.mjs');
  await persist({});
  assert.equal(fields['remember-device'].checked,false);
  assert.equal(fields['device-label'].textContent,'This session only');
  assert.match(warning.textContent,/could not save/);
});

const read=path=>readFileSync(path,'utf8');
test('Private entries discourage indexing, have unique IDs and use versioned scripts',()=>{
  const routes=['campus','campus/room','campus/preferences','school-admin','pt-br/school-admin','portal',
    ...readdirSync('portal',{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>'portal/'+d.name)];
  const version=privateVersion(read);
  for(const route of routes){
    const html=read(route+'/index.html');
    assert.match(html,/name="robots" content="noindex/,route);
    const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
    assert.equal(ids.length,new Set(ids).size,route);
    for(const [,id] of html.matchAll(/<label[^>]* for="([^"]+)"/g))assert.ok(ids.includes(id),route+' '+id);
    assert.ok(versionPage(html,version).includes('/assets/js/site.js'+version),route);
  }
  for(const path of privateAssets){
    const source=versionSource(read(path),version);
    assert.doesNotMatch(source,/(?:from |import\()['"](?:\.\/|\/assets\/js\/)[\w-]+\.mjs['"]/);
  }
});

test('Private text and focus colours have sufficient contrast across school themes',()=>{
  const css=read('assets/css/site.css');
  const colours=key=>[...css.matchAll(new RegExp('--ws-'+key+':#([a-f0-9]{6})','g'))].map(x=>x[1]);
  const luminance=hex=>hex.match(/../g).map(pair=>parseInt(pair,16)/255)
    .map(c=>c<=0.04045?c/12.92:((c+.055)/1.055)**2.4)
    .reduce((sum,c,i)=>sum+c*[.2126,.7152,.0722][i],.05);
  const light=['paper','surface','wash'].flatMap(colours);
  const dark=['ink','dim','green','forest'].flatMap(colours);
  assert.ok(light.length>=5 && dark.length>=8);
  for(const bg of light){
    for(const fg of dark)assert.ok(luminance(bg)/luminance(fg)>=4.5,fg+' on '+bg);
    assert.ok(luminance(bg)/luminance('995b0f')>=3);
  }
});

test('Compressed private source stays within the Release 72 regression budget',()=>{
  for(const [file,kib] of [['css/site.css',76],['js/site.js',60],['js/school-desk.mjs',52]])
    assert.ok(gzipSync(read('assets/'+file)).length<=1024*kib,file);
});

test('Launch review is only available to an admin in HQ',()=>{
  for(const role of ['admin','learner','staff',undefined])for(const hq of [true,false]){
    assert.equal(workspaceViews(role,hq,false).includes('launch'),hq && role==='admin');
  }
});

test('Launch coverage separates schools, active teachers, linked accounts and current confirmations',()=>{
  const teacher=(school,active,assigned,confirmedAt)=>({active,assigned,coverage:{school,confirmedAt}});
  const yes='2026-12-30T12:00:00Z';
  assert.deepEqual(launchCoverage([
    teacher('english',true,true,yes),teacher('english',false,true,yes),
    teacher('english',true,false,yes),teacher('portuguese',true,true,null)
  ]),[
    {school:'english',positions:3,active:2,linked:1,confirmed:1},
    {school:'portuguese',positions:1,active:1,linked:1,confirmed:0}
  ]);
  assert.deepEqual(launchCoverage([teacher('english',true,true,yes)])[1],
    {school:'portuguese',positions:0,active:0,linked:0,confirmed:0});
  assert.equal(launchCoverage(null),null);
  assert.equal(launchCoverage([{assigned:true,active:true}]),null);
  assert.equal(launchCoverage([teacher('unknown',true,true,yes)]),null);
});

test('Signed-out HQ language link keeps only allowlisted destinations, not private query parameters',()=>{
  const en='https://ash-tra.com/school-admin/';
  const pt='https://ash-tra.com/pt-br/school-admin/';
  assert.equal(hqLanguageURL(pt,en+'?section=launch&order=private#fragment').href,pt+'?section=launch');
  assert.equal(hqLanguageURL(en,pt+'?section=operations').href,en+'?section=operations');
  assert.equal(hqLanguageURL(pt,en+'?section=not-permitted&pane=private').href,pt);
  assert.equal(hqLanguageURL(en,pt).href,en);
});
