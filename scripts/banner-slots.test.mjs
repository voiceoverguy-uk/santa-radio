import test from 'node:test';
import assert from 'node:assert/strict';
import { slotWarning, slotTime } from '../src/lib/bannerSlots.js';
const slot={start:'2026-12-24T12:00',end:'2026-12-24T14:00',banner:{id:'kammy'}};
test('display GMT, independent of owner timezone',()=>{
 assert.equal(slotTime(slot),'24 Dec 2026 · 12:00–14:00 GMT');
});
test('different designs clash, identical slot is safe and adjacent times warn of replacement',()=>{
 assert.equal(slotWarning(slot,'kammy',slot.start,slot.end),'');
 assert.equal(slotWarning(slot,'other',slot.start,slot.end),'Time clash');
 assert.equal(slotWarning(slot,'other','2026-12-24T11:00','2026-12-24T12:30'),'Time clash');
 assert.equal(slotWarning(slot,'other',slot.end,'2026-12-24T15:00'),'Replaces existing slot');
 assert.equal(slotWarning(null,'other',slot.start,slot.end),'');
});
