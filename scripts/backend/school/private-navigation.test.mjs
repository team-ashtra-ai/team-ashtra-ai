import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {workspaceViews,workspaceStart,upcomingOnPage} from '../../../assets/js/school-desk.mjs';
import {routeSection,sectionURL} from '../../../assets/js/private-navigation.mjs';

test('private entry pages mount one desk and use the Campus request policy',()=>{
  const read=path=>readFileSync(new URL('../../../'+path,import.meta.url),'utf8');
  const headers=read('_headers');
  const policy=path=>headers.split('/'+path+'/*\n')[1]?.split('\n/')[0]?.trim();
  const entries=['campus','learner','teacher','pt-br/learner','pt-br/teacher','portal','application/confirmation','booking/confirmation','checkout',
    'email/verify','enrolment/confirmation','newsletter/confirmation','newsletter/unsubscribe',
    'payment/success','payment/failed','submission/confirmation',
    ...readdirSync(new URL('../../../portal/',import.meta.url),{withFileTypes:true})
      .filter(item=>item.isDirectory()).map(item=>'portal/'+item.name)];
  for(const path of entries){
    const page=read(path+'/index.html');
    for(const id of ['gate','desk','login','course-office','school-workspace','logout'])
      assert.equal(page.split('id="'+id+'"').length,2,path+' '+id);
    assert.match(page,/noindex,nofollow/);
    assert.doesNotMatch(page,/data-public|site-fallback/);
    assert.equal(policy(path.replace(/^(portal|payment)\/.+$/,'$1')),policy('campus'),path);
  }
  assert.match(policy('campus'),/private, no-store/);
  assert.match(policy('campus'),/rpc\/ashtra_school_desk /);
  for(const route of ['learner','teacher','pt-br/learner','pt-br/teacher','admin','pt-br/admin'])
    assert.match(policy(route),/private, no-store/);
  assert.ok(headers.split('\n').every(line=>line.length<2000));
});
test('URL and restored view choices stay inside the current role',()=>{
  const learner=workspaceViews('learner',false,true), teacher=workspaceViews('staff',false,false);
  const start=(path,query,prior,payment)=>workspaceStart(learner,path,query,prior,payment);
  assert.equal(start('/portal/settings/'),'settings');
  assert.equal(start('/portal/profile/'),'profile');
  assert.equal(start('/portal/assignments/'),'office');
  assert.equal(start('/portal/payments/'),'packages');
  assert.equal(start('/payment/success/'),'packages');
  assert.equal(start('/campus/','credits','profile',true),'packages');
  assert.equal(start('/campus/','credits','progress',false),'progress');
  for(const key of ['staff','operations','email','contacts','insights','hours','constructor'])
    assert.equal(start('/campus/',key,key),'lessons');
  assert.equal(workspaceStart(teacher,'/portal/profile/','credits','office',true),'lessons');
  assert.equal(workspaceStart(teacher,'/campus/','hours'),'hours');
  assert.equal(workspaceStart(workspaceViews('admin',true,false),'/school-admin/','staff'),'staff');
  assert.equal(workspaceStart(learner,'/learner/booking/'),'schedule');
  assert.equal(workspaceStart(teacher,'/teacher/availability/'),'hours');
  assert.equal(workspaceStart(workspaceViews('admin',true,false),'/admin/launch/','',null,false,true),'launch');
  assert.equal(routeSection('/learner/payments/','learner'),'packages');
  assert.equal(routeSection('/teacher/classroom/','staff'),'lessons');
  assert.equal(routeSection('/admin/finance/','admin',true),'packages');
  assert.equal(routeSection('/admin/teachers/','learner'),undefined);
  assert.equal(sectionURL('https://ash-tra.com/learner/','schedule',null,'learner').pathname,'/learner/booking/');
  assert.equal(sectionURL('https://ash-tra.com/pt-br/admin/','launch',null,'admin',true).pathname,'/pt-br/admin/launch/');
});
test('every proposed bilingual role route resolves only inside its assigned workspace',()=>{
  const routes={
    learner:{'':'lessons',lessons:'lessons',booking:'schedule',classroom:'lessons',progress:'progress',homework:'materials',payments:'packages',profile:'profile'},
    teacher:{'':'lessons',lessons:'lessons',classroom:'lessons',students:'progress',calendar:'lessons',availability:'hours',earnings:'lessons',profile:'settings'},
    admin:{'':'overview',learners:'contacts',teachers:'staff',lessons:'lessons',finance:'packages',settings:'operations',launch:'launch'},
  };
  for(const [role,paths] of Object.entries(routes)){
    const root=role==='admin'?'admin':role;
    const actor=role==='teacher'?'staff':role;
    for(const [path,view] of Object.entries(paths)){
      const suffix=path?path+'/':'';
      for(const prefix of ['', 'pt-br/'])
        assert.equal(routeSection('/'+prefix+root+'/'+suffix,actor,role==='admin'),view,role+' '+prefix+suffix);
    }
  }
  for(const path of ['/teacher/','/teacher/lessons/','/admin/','/admin/launch/'])
    assert.equal(routeSection(path,'learner'),undefined,path+' learner denial');
  for(const path of ['/learner/','/learner/lessons/','/admin/','/admin/launch/'])
    assert.equal(routeSection(path,'staff'),undefined,path+' teacher denial');
  for(const path of ['/learner/','/teacher/','/teacher/lessons/'])
    assert.equal(routeSection(path,'admin',true),undefined,path+' admin denial');
  assert.equal(routeSection('/pt-br/learner/homework/','learner'),'materials');
  assert.equal(routeSection('/pt-br/teacher/availability/','staff'),'hours');
  assert.equal(routeSection('/pt-br/admin/settings/','admin',true),'operations');
});
test('lesson highlight follows server time and skips unresolved, finished and cancelled bookings',()=>{
  const now='2027-01-01T10:00Z';
  const item={status:'confirmed',start:now,end:'2027-01-01T11:00Z'};
  const later={...item,start:'2027-01-01T14:00Z',end:'2027-01-01T15:00Z'};
  const excluded=[{status:'cancelled'},{status:'held'},{calendarState:'pending'},{calendarState:'review'},
    {paymentReview:true},{end:now},{outcome:'completed'},{start:'bad'}].map(x=>({...item,...x}));
  assert.equal(upcomingOnPage(excluded,now),undefined);
  const list=[later,...excluded,item];
  assert.equal(upcomingOnPage(list,now),item);
  assert.equal(list[0],later);
});

import {privateAssets,privateVersion,versionSource,versionPage} from '../../private-assets.mjs';
test('private HTML, stylesheet and every module import change cache key together',()=>{
  const source=file=>readFileSync(new URL('../../../'+file,import.meta.url),'utf8');
  const key=privateVersion(source);
  for(const file of privateAssets){
    const changed=privateVersion(name=>source(name)+(file===name?'/*changed*/':''));
    assert.notEqual(key,changed);
    const result=versionSource(source(file),key);
    assert.equal(versionSource(result,key),result);
    for(const [,specifier] of result.matchAll(/(?:import\(\s*|from\s+)['"]([^'"]+\.mjs[^'"]*)['"]/g))
      assert.ok(specifier.endsWith(key),specifier);
  }
  for(const route of ['campus','learner','teacher','admin','pt-br/learner','pt-br/teacher','pt-br/admin','portal/register','portal/payments','campus/room','campus/preferences',
    'school-admin','pt-br/school-admin']){
    const page=versionPage(source(route+'/index.html'),key);
    assert.equal(page.split(key).length,3,route);
    assert.equal(versionPage(page,key),page);
  }
  const publicPage=source('index.html');
  assert.equal(versionPage(publicPage,key),publicPage);
});
