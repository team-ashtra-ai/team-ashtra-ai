import test from 'node:test';
import assert from 'node:assert/strict';
import {sectionURL, readSection} from '../../../assets/js/private-navigation.mjs';
import {workspaceStart,workspaceViews} from '../../../assets/js/school-desk.mjs';
import {lessonPreference} from '../../../assets/js/lesson-availability.mjs';

const start='https://ash-tra.com/campus/?lang=pt&view=credits&teacher=11111111-1111-4111-8111-111111111111&programme=celpe&start=2099-01-01T12%3A00%3A00.000Z';
test('history keeps lesson coordinates and language without copying private fragments',()=>{
  const office=sectionURL(start+'#claim=private','office','tasks');
  assert.equal(office.hash,'');
  assert.equal(office.searchParams.get('pane'),'tasks');
  const profile=sectionURL(office,'profile');
  assert.equal(profile.searchParams.has('pane'),false);
  assert.equal(profile.searchParams.get('lang'),'pt');
  assert.equal(lessonPreference(profile.search),lessonPreference(new URL(start).search));
  assert.ok(lessonPreference(profile.search));
});
test('restoration cannot give another role access or override payment readback',()=>{
  const learner=workspaceViews('learner',false,true);
  const teacher=workspaceViews('staff',false,false);
  for (const key of ['hours','staff','__proto__','operations','email','contacts','insights']) {
    assert.equal(readSection(sectionURL(start,key),learner),undefined);
  }
  assert.equal(readSection(sectionURL(start,'office'),teacher),undefined);
  assert.equal(readSection(sectionURL(start,'hours'),teacher),'hours');
  const staffWithOffice=workspaceViews('staff',false,true);
  const staffOffice=sectionURL('https://ash-tra.com/teacher/lessons/','office',undefined,'staff');
  assert.equal(staffOffice.pathname,'/teacher/lessons/');
  assert.equal(readSection(staffOffice,staffWithOffice),'office');
  assert.equal(workspaceStart(learner,'/campus/','credits',readSection(sectionURL(start,'profile'),learner),true),'packages');
});
