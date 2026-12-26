import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nameRequestsOpen } from '../src/lib/nameRequestSeason.js';
import { createNameRequestHandler } from '../server/name-requests.js';

test('requests open November 1 and close January 1 at UK midnight every year', () => {
  for (const year of [2026, 2027, 2028]) {
    for (const [date, open] of [
      [`${year}-10-31T23:59:59Z`, false],
      [`${year}-11-01T00:00:00Z`, true],
      [`${year}-12-24T23:59:59Z`, true],
      [`${year}-12-25T00:00:00Z`, true],
      [`${year}-12-31T23:59:59Z`, true],
      [`${year + 1}-01-01T00:00:00Z`, false],
      [`${year}-01-01T12:00:00Z`, false],
      [`${year}-07-01T12:00:00Z`, false],
    ]) assert.equal(nameRequestsOpen(new Date(date)), open, date);
  }
});

test('closed season refuses submissions before storage or request limits are touched', async () => {
  const unexpected = () => { throw new Error('Should not reach storage or limits'); };
  const handler = createNameRequestHandler({ setting: async () => 'auto', now: () => new Date('2027-01-01T00:00:00Z'), save: unexpected, limit: unexpected });
  const res = { set() { return this; }, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
  await handler({ method: 'POST', headers: {}, body: { name: 'Example' } }, res);
  assert.equal(res.code, 403);
  assert.equal(res.body.code, 'NAME_REQUESTS_CLOSED');
});

test('only the owner can override the calendar, including for already-open forms', async t => {
  const previous = process.env.STUDIO_OWNER_TOKEN;
  const token = 'x'.repeat(48);
  process.env.STUDIO_OWNER_TOKEN = token;
  t.after(() => {
    if (previous === undefined) delete process.env.STUDIO_OWNER_TOKEN;
    else process.env.STUDIO_OWNER_TOKEN = previous;
  });
  let mode = 'auto', saves = 0, date = '2026-12-25';
  const handler = createNameRequestHandler({
    setting: async next => mode = next ?? mode,
    now: () => new Date(date),
    limit: async () => {}, identify: () => ({}), contactFor: async () => null,
    save: async () => { saves++; return {}; },
  });
  async function call(method, body, owner = false) {
    const res = { code: 200, set() { return this; }, status(code) { this.code = code; return this; }, json(data) { this.body = data; } };
    const headers = owner ? { authorization: `Bearer studio-owner.${token}` } : {};
    await handler({ method, query: { view: 'availability' }, headers, body }, res);
    return res;
  }
  const update = value => call('PATCH', { action: 'set-mode', mode: value }, true);
  assert.deepEqual((await call('GET')).body, { mode: 'auto', open: true });
  assert.equal((await call('PATCH', { action: 'set-mode', mode: 'off' })).code, 403);
  assert.equal((await update('bad')).code, 400);
  assert.equal(mode, 'auto');
  assert.equal((await call('POST', { name: 'Flipper' })).body.saved, true);
  assert.equal((await update('off')).body.open, false);
  assert.equal((await call('POST', { name: 'Flipper' })).code, 403);
  assert.equal(saves, 1);
  date = '2027-07-01';
  assert.equal((await update('on')).body.open, true);
  assert.equal((await call('POST', { name: 'Flipper' })).body.saved, true);
  assert.equal((await update('auto')).body.open, false);
  assert.equal((await call('GET')).body.open, false);
});

test('paid only checks the purchase again on every name and spelling submission', async () => {
  let entitled = false, saves = 0;
  const handler = createNameRequestHandler({
    setting: async () => 'paid', now: () => new Date('2027-06-01'),
    purchaseFor: async () => entitled && 'verified-purchase',
    limit: async () => {}, identify: () => ({}),
    contactFor: async (_, id) => { assert.equal(id, 'verified-purchase'); return null; },
    save: async () => { saves++; return {}; },
  });
  async function call(method, studio, body) {
    const res = { code: 200, set() { return this; }, status(code) { this.code = code; return this; }, json(data) { this.body = data; } };
    await handler({ method, query: { view: 'availability', studio }, headers: {}, body }, res);
    return res;
  }
  for (const studio of ['kids', 'dad']) {
    const body = { name: 'Flipper', studio, source: 'paid' };
    entitled = false;
    assert.equal((await call('GET', studio)).body.open, false);
    assert.equal((await call('POST', studio, body)).code, 403);
    assert.equal((await call('POST', studio, { ...body, recordingId: 'abc' })).code, 403);
    entitled = true;
    assert.equal((await call('GET')).body.open, false);
    assert.equal((await call('GET', studio)).body.open, true);
    assert.equal((await call('POST', studio, { name: 'Flipper' })).code, 403);
    assert.equal((await call('POST', studio, body)).body.saved, true);
  }
  assert.equal(saves, 2);
});
