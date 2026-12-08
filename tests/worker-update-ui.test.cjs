// Real install/update lifecycle at the manual Refresh App entry point. The
// synthetic server varies only the cache version and an asset's availability.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
let revision=0,failAsset=false,failedAssetRequests=0;
const cacheName=n=>'coffee-gazette-fixture-v'+n;
const server=http.createServer(async(req,res)=>{
 const relative=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
 if(relative.includes('..')){res.statusCode=400;return res.end();}
 if(failAsset&&relative==='auto-backup.js'){failedAssetRequests++;res.statusCode=503;return res.end('Synthetic temporarily unavailable asset');}
 try{
  let body=await fs.readFile(path.join(__dirname,'..',relative));
  if(relative==='sw.js'){body=body.toString().replace(/const CACHE_NAME = "[^"]+";/,'const CACHE_NAME = "'+cacheName(revision)+'";');res.setHeader('Cache-Control','no-store');}
  res.setHeader('Content-Type',relative.endsWith('.js')?'application/javascript':relative.endsWith('.html')?'text/html':relative.endsWith('.css')?'text/css':'application/octet-stream');res.end(body);
 }catch{res.statusCode=404;res.end('Not found');}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844}});
  await context.route('https://fonts.**',r=>r.abort());
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/');
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;if(!navigator.serviceWorker.controller)await new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));});
  const refresh=async()=>{
   await page.getByRole('button',{name:'Settings, export, and import'}).click();
   await Promise.all([page.waitForEvent('load'),page.getByRole('button',{name:'↺ Reload from GitHub',exact:true}).click()]);
   await page.getByText('The Coffee Gazette',{exact:true}).waitFor();
  };
  revision=1;failAsset=true;
  await refresh();
  await page.waitForFunction(async name=>{const reg=await navigator.serviceWorker.getRegistration();return !!reg?.active&&!reg.installing&&!reg.waiting&&(await caches.keys()).includes(name);},cacheName(0));
  assert.ok(failedAssetRequests>0,'new installation attempted the unavailable asset');
  assert.equal(await page.evaluate(async name=>{const res=await (await caches.open(name)).match('./index.html');return res?.ok;},cacheName(0)),true);
  await context.setOffline(true);await page.reload();
  await page.getByText('The Coffee Gazette',{exact:true}).waitFor();
  await context.setOffline(false);revision=2;failAsset=false;
  await refresh();
  await page.waitForFunction(async names=>{const keys=await caches.keys(),reg=await navigator.serviceWorker.getRegistration();return reg?.active?.state==='activated'&&!reg.installing&&keys.includes(names[1])&&!keys.includes(names[0]);},[cacheName(0),cacheName(2)]);
  await context.setOffline(true);await page.reload();
  await page.getByText('The Coffee Gazette',{exact:true}).waitFor();
  await page.getByRole('button',{name:'+ Log New Bean',exact:true}).click();
  await page.getByLabel('Bean Name',{exact:true}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('Coffee real worker update UI: failed asset installation retains healthy prior shell/offline reopen; successful later installation activates new cache, retires old cache and reopens offline with usable manual entry');
  await context.close();
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
