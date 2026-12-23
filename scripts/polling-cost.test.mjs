import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { pollWhileVisible } from '../src/lib/visiblePolling.js';

const settle = () => new Promise(resolve => setImmediate(resolve));
function setup(t) {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1800000000000 });
  globalThis.document = new EventTarget();
  globalThis.window = new EventTarget();
  t.after(() => {
    for (const cleanup of globalThis.cleanups || []) cleanup?.();
    delete globalThis.cleanups;
    delete globalThis.document;
    delete globalThis.window;
  });
  return hidden => {
    document.hidden = hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  };
}

test('hidden displays stop, collection slows, return refreshes once and cleanup stops both', async t => {
  const hide = setup(t);
  let display = 0, collection = 0;
  const stop = pollWhileVisible(() => display++, 2500);
  const end = pollWhileVisible(() => collection++, 15000, 60000);
  await settle();
  hide(true);
  for (let i = 0; i < 60; i++) {
    t.mock.timers.tick(1000);
    await settle();
  }
  assert.deepEqual([display, collection], [1, 2]);
  hide(false);
  await settle();
  stop();
  end();
  t.mock.timers.tick(60000);
  assert.deepEqual([display, collection], [2, 3]);
});

test('a slow dashboard read never overlaps a resume', async t => {
  const hide = setup(t);
  let calls = 0, release;
  const stop = pollWhileVisible(() => {
    calls++;
    return new Promise(resolve => { release = resolve; });
  }, 2500);
  hide(true);
  hide(false);
  t.mock.timers.tick(10000);
  assert.equal(calls, 1);
  release();
  await settle();
  assert.equal(calls, 2);
  stop();
  release();
  await settle();
});

// Run the actual polling effect without mounting a UI. Only React and HTTP are stubbed.
const hooks = registerHooks({
  resolve(name, context, next) {
    if (name !== 'react') return next(name, context);
    const source = 'export const useState=x=>[x,()=>{}], useRef=current=>({current}), useEffect=f=>globalThis.cleanups.push(f())';
    return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(source) };
  }
});
const { default: useRadioMetadata } = await import('../src/components/useRadioMetadata.js');
hooks.deregister();

for (const listening of [true, false]) {
  test('one hour with three-minute tracks, listening=' + listening, async t => {
    setup(t);
    globalThis.cleanups = [];
    globalThis.location = new URL('https://www.santaradio.co.uk/');
    t.after(() => { delete globalThis.location; });
    const count = { listener: 0 };
    t.mock.method(globalThis, 'fetch', async url => {
      const part = new URL(url, 'http://localhost').searchParams.get('part');
      count[part]++;
      return { ok: true, json: async () => ({
        currentStatus: 'ready', current: { artist: 'Test', title: String(Math.floor(Date.now()/180000)) },
        serverTime: Date.now(), upcomingStatus: 'ready',
        upcoming: [1,2,3].map(i => ({artist: 'Test', title: String(i), startedAt: Date.now()+i*180000}))
      }) };
    });
    useRadioMetadata(listening);
    await settle();
    for (let i = 1; i < 720; i++) {
      t.mock.timers.tick(5000);
      await settle();
    }
    t.diagnostic(JSON.stringify(count));
    assert.deepEqual(count, { listener: 12 });
  });
}
