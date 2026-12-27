const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const cache = new Map();
function load(file) {
  const full = path.resolve(root, file);
  if (cache.has(full)) return cache.get(full);
  if (full.endsWith('.json')) return JSON.parse(fs.readFileSync(full, 'utf8'));
  const exports = {};
  cache.set(full, exports);
  const js = ts.transpileModule(fs.readFileSync(full, 'utf8'), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true,
  }}).outputText;
  vm.runInNewContext(js, { exports, Date, Intl, console, require(spec) {
    let target = spec.startsWith('@/') ? path.join(root, spec.slice(2)) : path.resolve(path.dirname(full), spec);
    if (!path.extname(target)) target += '.ts';
    return load(path.relative(root, target));
  }}, { filename: full });
  return exports;
}
const stops = load('data/santaRouteStops.ts');
const route = load('lib/santaRoute.ts');
const base = load('data/santaItinerary.json');
const added = load('data/santaItinerary2027Additions.json');
const cityPostcards = load('data/deliveryPostcards2027.json');

test('2026 remains at 290 and 2027 expands to exactly 350 unique stops', () => {
  assert.equal(base.length, 290);
  assert.equal(added.length, 60);
  assert.equal(stops.getSantaStops(2026).length, 290);
  assert.equal(stops.getSantaStops(2027).length, 350);
  assert.equal(stops.getSantaStops(2028).length, 350);
  assert.equal(stops.getSantaStops(2025).length, 290);
  assert.equal(new Set(stops.getSantaStops(2027).map(stop => stop.id)).size, 350);
  assert.equal(stops.getSantaStops(2026).some(stop => stop.id === 'wakefield'), false);
  assert.equal(stops.getSantaStops(2027).some(stop => stop.id === 'wakefield'), true);
});
test('sixty additions have valid coordinates and working IANA time zones', () => {
  for (const stop of added) {
    assert.ok(Math.abs(stop.lat) <= 90, stop.id);
    assert.ok(Math.abs(stop.lng) <= 180, stop.id);
    assert.ok(stop.countryCode && stop.mapRegion && stop.name, stop.id);
    assert.doesNotThrow(() => new Intl.DateTimeFormat('en-GB', {timeZone:stop.timeZone}), stop.id);
  }
});
test('2027 Christmas Eve has one distinct scheduled entry for every destination', () => {
  for (const [year, count] of [[2026,290],[2027,350]]) {
    const schedule = stops.getScheduledStops(year);
    assert.equal(schedule.length, count);
    assert.equal(new Set(schedule.map(entry => entry.stop.id)).size, count);
    const ordered = schedule.toSorted((a,b)=>a.arrival.getTime()-b.arrival.getTime());
    assert.equal(ordered[0].stop.id,'kiritimati');
    assert.equal(ordered[ordered.length-1].stop.id,'honolulu');
    assert.equal(route.getJourneyEndTime(year).toISOString(),year+'-12-25T11:20:00.000Z');
    for(const entry of ordered) {
      assert.ok(entry.arrival >= new Date(year+'-12-24T10:00:00Z'),entry.stop.id);
      assert.ok(entry.departure <= route.getJourneyEndTime(year),entry.stop.id);
    }
  }
});
test('2027 postcards include exactly one original message per new stop',()=>{
  assert.equal(cityPostcards.length,60);
  const ids=new Set(added.map(stop=>stop.id));
  assert.equal(new Set(cityPostcards.map(p=>p.stopId)).size,60);
  for(const postcard of cityPostcards) {
    assert.ok(ids.has(postcard.stopId),postcard.stopId);
    assert.ok(postcard.message.length>35,postcard.stopId);
  }
});
test('at equivalent UTC timestamps, tracker progress uses the appropriate year count',()=>{
  for(const [year, count] of [[2026,290],[2027,350]]) {
    const now = new Date(year+'-12-24T16:00:00Z');
    const dashboard = route.getDashboardData(now);
    assert.equal(dashboard.mode,'LIVE');
    assert.equal(dashboard.totalStops,count);
    assert.equal(dashboard.visitedCount+dashboard.remainingCount,count);
  }
});


test('published 2027 app manifest exactly matches the website schedule', () => {
  const manifest = JSON.parse(fs.readFileSync(path.resolve(root,'../../public/tracker/2027/route.json'),'utf8'));
  assert.equal(manifest.year,2027);
  assert.equal(manifest.plannedStops,350);
  assert.equal(manifest.stops.length,350);
  const schedule = stops.getScheduledStops(2027).toSorted((a,b)=>a.arrival-b.arrival);
  schedule.forEach((entry,i)=>{
    const publicStop = manifest.stops[i];
    assert.equal(publicStop.id,entry.stop.id);
    assert.equal(publicStop.arrivalUtc,entry.arrival.toISOString());
    assert.equal(publicStop.departureUtc,entry.departure.toISOString());
  });
});


test('new UK and US destination postcards are selected at their arrival time',()=>{
  const delivery = load('lib/deliveryPostcards.ts');
  for(const id of ['wakefield','york','tampa','sacramento','galway','dubrovnik']) {
    const scheduled=stops.getScheduledStops(2027).find(entry=>entry.stop.id===id);
    assert.ok(scheduled,id);
    const postcard=delivery.getDeliveryPostcards(new Date(scheduled.arrival.getTime()+1000));
    const expected=cityPostcards.find(entry=>entry.stopId===id).message;
    assert.equal(postcard.messages[0],expected,id);
    assert.ok(postcard.key.startsWith(id+':'),id);
  }
});


test('next-year route is publicly browsable immediately after Christmas deliveries finish', () => {
  assert.equal(route.getPublishedRouteYear(new Date('2026-12-25T11:19:59Z')),2026);
  assert.equal(route.getPublishedRouteYear(new Date('2026-12-25T11:20:00Z')),2027);
  assert.equal(route.getPublishedRouteYear(new Date('2026-12-26T09:00:00Z')),2027);
  assert.equal(stops.getSantaStops(route.getPublishedRouteYear(new Date('2026-12-26T09:00:00Z'))).length,350);
  assert.equal(route.getPublishedRouteYear(new Date('2027-12-24T12:00:00Z')),2027);
  assert.equal(route.getChristmasEveYear(new Date('2026-12-26T09:00:00Z')),2026);
});
