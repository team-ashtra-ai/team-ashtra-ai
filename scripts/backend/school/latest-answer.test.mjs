import test from 'node:test';
import assert from 'node:assert/strict';
import {lessonFollowUp} from '../../../assets/js/school-desk.mjs';
test('the latest answer drives the teacher review queue',()=>{
  const now='2026-12-29T15:00Z';
  const lesson={status:'confirmed',end:'2026-12-29T14:00Z',teaching:true,
    outcome:'completed',published:true,answer:'First submission'};
  assert.equal(lessonFollowUp(lesson,now),'submitted');
  lesson.answerReview={version:1,reviewedAt:now};
  assert.equal(lessonFollowUp(lesson,now),null);
  lesson.answerReview={version:2,reviewedAt:null};
  assert.equal(lessonFollowUp(lesson,now),'submitted');
  assert.equal(lessonFollowUp({...lesson,teaching:false,own:true},now),null);
});
