const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function worker({ shell, fetch }) {
  const handlers = {}, stored = new Map(shell ? [['./index.html', new Response(shell)]] : []);
  const cache = {
    async match(key) { return stored.get(key)?.clone(); },
    async put(key, value) { stored.set(key, value.clone()); },
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('../sw.js'), 'utf8'), {
    self: { location: { origin: 'https://example.test' }, addEventListener: (type, fn) => handlers[type] = fn },
    caches: { open: async () => cache, match: key => cache.match(key) },
    fetch, Response, URL,
  });
  async function navigate() {
    let promise;
    handlers.fetch({ request: { url: 'https://example.test/coffee/', mode: 'navigate', method: 'GET' }, respondWith: p => promise = p });
    return promise;
  }
  return { navigate, stored, handlers };
}

test('HTTP 503 preserves the healthy shell for this navigation and the next offline launch', async () => {
  let online = true;
  const w = worker({ shell: 'healthy coffee shell', fetch: async () => {
    if (!online) throw new TypeError('offline');
    return new Response('temporary server error', { status: 503 });
  } });
  const response = await w.navigate();
  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'healthy coffee shell');
  assert.equal(await w.stored.get('./index.html').clone().text(), 'healthy coffee shell');
  online = false;
  assert.equal(await (await w.navigate()).text(), 'healthy coffee shell');
});

test('a first-load HTTP failure stays an HTTP failure and is never cached', async () => {
  const w = worker({ fetch: async () => new Response('unavailable', { status: 503 }) });
  assert.equal((await w.navigate()).status, 503);
  assert.equal(w.stored.has('./index.html'), false);
});

test('offline with no installed shell returns a network error response', async () => {
  const w = worker({ fetch: async () => { throw new TypeError('offline'); } });
  assert.equal((await w.navigate()).type, 'error');
});

test('a successful navigation replaces the shell', async () => {
  const w = worker({ shell: 'old shell', fetch: async () => new Response('new shell') });
  assert.equal(await (await w.navigate()).text(), 'new shell');
  assert.equal(await w.stored.get('./index.html').clone().text(), 'new shell');
});

test('delivery endpoints and non-GET requests bypass caching', () => {
  const w = worker({ fetch: () => { throw Error('must not fetch'); } });
  for (const [url, method] of [
    ['https://example.test/coffee/inbox/batch.json', 'GET'],
    ['https://example.test/coffee/delivery-key.json', 'GET'],
    ['https://api.github.com/repos/asre1212/coffee/contents/inbox', 'GET'],
    ['https://example.test/coffee/', 'POST'],
  ]) {
    w.handlers.fetch({ request: { url, method, mode: 'navigate' }, respondWith: () => assert.fail('must bypass') });
  }
});

test('a previous cache-first worker cannot reuse the old timerless app.js', () => {
  const html = fs.readFileSync(require.resolve('../index.html'), 'utf8');
  const sw = fs.readFileSync(require.resolve('../sw.js'), 'utf8');
  const version = sw.match(/CACHE_NAME = "coffee-gazette-v([^"]+)"/)[1];
  const script = 'app.js?v=' + version;
  assert.ok(html.includes('src="' + script + '"'));
  assert.ok(sw.includes('"./' + script + '"'), 'also precache the exact offline bundle');
});
