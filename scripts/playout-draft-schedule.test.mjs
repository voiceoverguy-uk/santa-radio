import test from 'node:test';
import assert from 'node:assert/strict';
import {refreshScheduleChoices,scheduleDraftProtected,SCHEDULE_DRAFT_IDLE_MS} from '../src/lib/playoutDraftSchedule.js';
const program={intervalSeconds:900,selectedId:'tree',enabledIds:['tree','snow']};
const draft={intervalSeconds:0,selectedId:'all-activities',enabledIds:['snow'],scale:.7,x:123};
test('untouched sources use the schedule choices without replacing artwork settings',()=>{
 assert.deepEqual(refreshScheduleChoices(draft,program,undefined,1000),{...draft,...program});
});
test('edits survive source switching and polling for fifteen minutes',()=>{
 assert.equal(refreshScheduleChoices(draft,program,1000,1000+SCHEDULE_DRAFT_IDLE_MS-1),draft);
});
test('expiry uses the latest schedule, and retains saved design settings',()=>{
 const latest={...program,intervalSeconds:300};
 assert.deepEqual(refreshScheduleChoices(draft,latest,1000,1000+SCHEDULE_DRAFT_IDLE_MS),{...draft,...latest});
});
test('new editing extends protection independently for each source',()=>{
 const now=SCHEDULE_DRAFT_IDLE_MS+2000;
 assert.equal(scheduleDraftProtected(1000,now),false);
 assert.equal(scheduleDraftProtected(now-100,now),true);
});
