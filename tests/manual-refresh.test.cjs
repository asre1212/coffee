const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

// Execute the actual handler maintained in app source; no UI implementation copy.
const source = fs.readFileSync(require.resolve('../src/app.jsx'), 'utf8');
const start = source.indexOf('      const refreshApp = async () => {');
const end = source.indexOf('      const handleImportFile', start);
const handler = source.slice(start, end) + '\nrefreshApp();';

function refresh(registration) {
  let updates = 0, reloads = 0;
  const requested = [];
  return {
    get updates() { return updates; },
    get reloads() { return reloads; },
    requested,
    run: () => vm.runInNewContext(handler, {
      URL,
      document: { baseURI: 'https://example.test/coffee/index.html' },
      navigator: { serviceWorker: {
        async getRegistration(scope) { requested.push(scope); return registration && { ...registration, update: async () => { updates++; if (registration.fail) throw Error('offline'); } }; },
        getRegistrations() { assert.fail('must not enumerate or update sibling registrations'); },
      } },
      caches: { keys() { assert.fail('must retain healthy caches'); }, delete() { assert.fail('must retain healthy caches'); } },
      window: { caches: true, location: { reload() { reloads++; } } },
    }),
  };
}

test('manual refresh updates only the exact Coffee scope and retains caches', async () => {
  const w = refresh({ scope: 'https://example.test/coffee/' });
  await w.run();
  assert.deepEqual(w.requested, ['https://example.test/coffee/']);
  assert.equal(w.updates, 1);
  assert.equal(w.reloads, 1);
});

test('a covering parent registration is not updated', async () => {
  const w = refresh({ scope: 'https://example.test/' });
  await w.run();
  assert.equal(w.updates, 0);
  assert.equal(w.reloads, 1);
});

test('offline update failure still reloads the retained healthy shell', async () => {
  const w = refresh({ scope: 'https://example.test/coffee/', fail: true });
  await w.run();
  assert.equal(w.updates, 1);
  assert.equal(w.reloads, 1);
});
