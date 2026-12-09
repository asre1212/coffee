// Real service-worker navigation and manual refresh regression on a synthetic,
// same-origin two-app server. No remote journal, token, or personal data is used.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const root = path.join(__dirname, '..');
let failCoffee = false;
const siblingHTML = '<!doctype html><title>Sibling app</title><h1>Sibling healthy shell</h1><script>navigator.serviceWorker.register("sw.js")</script>';
const siblingSW = `self.addEventListener('install',e=>e.waitUntil(caches.open('sibling-v1').then(c=>c.add('/sibling/')).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));self.addEventListener('fetch',e=>{if(e.request.mode==='navigate')e.respondWith(fetch(e.request).catch(()=>caches.match('/sibling/')))});`;
const server = http.createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  if (pathname === '/sibling/sw.js') { res.setHeader('Content-Type', 'application/javascript'); return res.end(siblingSW); }
  if (pathname === '/sibling/') { res.setHeader('Content-Type', 'text/html'); return res.end(siblingHTML); }
  if (failCoffee && pathname === '/coffee/') { res.writeHead(503, {'Content-Type':'text/html'}); return res.end('<h1>Temporary server error</h1>'); }
  if (!pathname.startsWith('/coffee/')) { res.statusCode = 404; return res.end(); }
  const file = path.join(root, pathname.slice('/coffee/'.length) || 'index.html');
  try {
    const body = await fs.readFile(file);
    res.setHeader('Content-Type', file.endsWith('.js') ? 'application/javascript' : file.endsWith('.html') ? 'text/html' : file.endsWith('.css') ? 'text/css' : 'application/octet-stream');
    res.end(body);
  } catch { res.statusCode = 404; res.end('Not found'); }
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM_PATH, args:['--no-sandbox','--disable-dev-shm-usage']});
  try {
    const context = await browser.newContext({viewport:{width:390,height:844}});
    await context.route('https://fonts.**', r=>r.abort());
    const coffee = await context.newPage(), sibling = await context.newPage();
    await coffee.goto(origin + '/coffee/');
    await coffee.evaluate(async()=>{ await navigator.serviceWorker.ready; if(!navigator.serviceWorker.controller)await new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true})); });
    await sibling.goto(origin + '/sibling/');
    await sibling.evaluate(async()=>{ await navigator.serviceWorker.ready; if(!navigator.serviceWorker.controller)await new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true})); });
    const before = await sibling.evaluate(async()=>({scopes:(await navigator.serviceWorker.getRegistrations()).map(r=>r.scope).sort(), shell:await (await caches.open('sibling-v1')).match('/sibling/').then(r=>r?r.text():null)}));
    failCoffee = true;
    const response = await coffee.reload();
    assert.equal(response.status(), 200);
    await coffee.getByText('The Coffee Gazette',{exact:true}).waitFor();
    assert.equal(await coffee.evaluate(()=>document.documentElement.scrollWidth > innerWidth),false);
    await context.setOffline(true);
    await coffee.reload();
    await coffee.getByText('The Coffee Gazette',{exact:true}).waitFor();
    await sibling.reload();
    await sibling.getByRole('heading',{name:'Sibling healthy shell'}).waitFor();
    await context.setOffline(false);
    failCoffee = false;
    await coffee.getByRole('button',{name:'Settings, export, and import'}).click();
    await Promise.all([coffee.waitForEvent('load'),coffee.getByRole('button',{name:'↺ Reload from GitHub',exact:true}).click()]);
    await coffee.getByText('The Coffee Gazette',{exact:true}).waitFor();
    const after = await sibling.evaluate(async()=>({scopes:(await navigator.serviceWorker.getRegistrations()).map(r=>r.scope).sort(), shell:await (await caches.open('sibling-v1')).match('/sibling/').then(r=>r?r.text():null)}));
    assert.deepEqual(after,before);
    await context.setOffline(true);
    await coffee.reload();
    await coffee.getByText('The Coffee Gazette',{exact:true}).waitFor();
    await sibling.reload();
    await sibling.getByRole('heading',{name:'Sibling healthy shell'}).waitFor();
    console.log('390x844 Chromium: healthy Coffee shell survives HTTP503, true offline reload, and online manual refresh followed by offline reopening; sibling cache/registration/offline navigation intact');
    await context.close();
  } finally { await browser.close(); await new Promise(resolve=>server.close(resolve)); }
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
