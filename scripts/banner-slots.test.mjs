import test from 'node:test';
import assert from 'node:assert/strict';
import { freeSlots, slotWarning, slotTime } from '../src/lib/bannerSlots.js';
const slot={start:'2026-12-24T12:00',end:'2026-12-24T14:00',banner:{id:'kammy'}};
test('display GMT, independent of owner timezone',()=>{
 assert.equal(slotTime(slot),'24 Dec 2026 · 12:00 – 14:00 GMT');
 assert.equal(slotTime({start:'2027-11-26T00:00',end:'2027-11-28T12:00'}),'26 Nov 2027 · 00:00 – 28 Nov 2027 12:00 GMT');
});
test('different designs clash, identical slot is safe and adjacent times are allowed',()=>{
 assert.equal(slotWarning(slot,'kammy',slot.start,slot.end),'Already scheduled');
 assert.equal(slotWarning(slot,'other',slot.start,slot.end),'Time clash');
 assert.equal(slotWarning(slot,'other','2026-12-24T11:00','2026-12-24T12:30'),'Time clash');
 assert.equal(slotWarning(slot,'other',slot.end,'2026-12-24T15:00'),'');
 assert.equal(slotWarning(null,'other',slot.start,slot.end),'');
});
test('free times handle unordered, adjacent and elapsed intervals without changing bookings',()=>{
 const at=time=>'2026-12-24T'+time;
 const range=(a,b)=>({start:at(a),end:at(b)});
 const list=[range('16:00','17:00'),slot,range('14:00','15:00')];
 const now=Date.parse(at('12:30')+'Z');
 assert.deepEqual(freeSlots(list,at('02:00'),at('18:00'),now),[range('15:00','16:00'),range('17:00','18:00')]);
 assert.equal(list[1],slot);
 assert.deepEqual(freeSlots([slot],at('12:30'),at('13:30'),now),[]);
});
