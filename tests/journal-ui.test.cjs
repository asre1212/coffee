const waitForAsync=require('./wait-for-async.cjs');
// Synthetic manual journal workflows through the real app at a mobile viewport.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const storageKey='coffee-gazette-data-v3';
const receipt={id:'123e4567-e89b-42d3-a456-426614174001',path:'inbox/123e4567-e89b-42d3-a456-426614174001.json',sha:'b'.repeat(40),acceptedAt:1700000000000};
const server=http.createServer(async(req,res)=>{
 const relative=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
 if(relative.includes('..')){res.statusCode=400;return res.end();}
 try{const body=await fs.readFile(path.join(__dirname,'..',relative));res.setHeader('Content-Type',relative.endsWith('.js')?'application/javascript':relative.endsWith('.html')?'text/html':relative.endsWith('.css')?'text/css':'application/octet-stream');res.end(body);}catch{res.statusCode=404;res.end('Not found');}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  await context.route('https://fonts.**',r=>r.abort());
  await context.addInitScript(({storageKey,receipt})=>{
   window.showDirectoryPicker=undefined;
   if(!localStorage.getItem(storageKey)&&!sessionStorage.getItem('fixture-seeded')){
    localStorage.setItem(storageKey,JSON.stringify({format:'assistant-local-collection',version:1,data:{beans:[],espresso:[],pourover:[],frenchpress:[],notes:''},receipts:[receipt]}));
    sessionStorage.setItem('fixture-seeded','yes');
   }
  },{storageKey,receipt});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/');
  const collection=()=>page.evaluate(()=>JournalInbox.readCollection(localStorage));
  await page.getByRole('button',{name:'+ Log New Bean',exact:true}).click();
  await page.getByLabel('Bean Name',{exact:true}).fill('Synthetic shared bean');
  await page.getByLabel('Roaster',{exact:true}).fill('Fixture roaster');
  await page.getByLabel('Brew Instructions',{exact:true}).fill('Synthetic espresso instructions');
  await page.getByLabel('Altitude — MASL',{exact:true}).fill('1500-1800');
  await page.getByPlaceholder('Search or type a country…').fill('Peru');
  await page.getByRole('button',{name:'Peru',exact:true}).click();
  await page.getByRole('button',{name:'Mark unrated',exact:true}).click();
  await page.getByRole('button',{name:'Log Bean',exact:true}).click();
  await page.getByText('Synthetic shared bean',{exact:true}).waitFor();
  let saved=await collection();const beanId=saved.data.beans[0].id;
  assert.equal(saved.data.espresso[0].rating,null);assert.equal(saved.receipts.length,1);
  await page.getByRole('button',{name:/Notes & Bookmarks/}).click();
  await page.getByPlaceholder('Places to buy from, shop hours, ratios you want to remember…').fill('Synthetic notes retained');
  await page.waitForFunction(()=>JournalInbox.readCollection(localStorage).data.notes==='Synthetic notes retained');
  await page.getByRole('button',{name:'▲ Pour Over',exact:true}).click();
  await page.getByRole('button',{name:'+ Log New Bean',exact:true}).click();
  await page.getByLabel('Use Existing Bean',{exact:true}).selectOption(beanId);
  await page.getByLabel('Bean Name',{exact:true}).fill('Synthetic renamed bean');
  await page.getByLabel('Brew Instructions',{exact:true}).fill('Synthetic pour-over instructions');
  await page.getByRole('button',{name:'Log Bean',exact:true}).click();
  await page.getByText('Synthetic renamed bean',{exact:true}).waitFor();
  saved=await collection();assert.equal(saved.data.beans.length,1);assert.equal(saved.data.beans[0].id,beanId);assert.equal(saved.data.pourover[0].beanId,saved.data.espresso[0].beanId);
  await page.getByRole('searchbox',{name:'Search beans'}).fill('not-a-fixture');
  await page.getByText('No matches.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Clear search',exact:true}).click();
  await page.getByRole('button',{name:'⊕ Origin',exact:true}).click();
  await page.getByText('1 ORIGINS · 2 TOTAL ENTRIES',{exact:true}).waitFor();
  await page.getByRole('button',{name:'← Back to Pour Over',exact:true}).click();
  await page.getByRole('button',{name:'▲ Altitude',exact:true}).click();
  await page.getByText('2 WITH ALTITUDE · 2 TOTAL ENTRIES',{exact:true}).waitFor();
  await page.getByRole('button',{name:'← Back to Pour Over',exact:true}).click();
  await page.getByRole('button',{name:'◉ Espresso',exact:true}).click();
  await page.locator('.bean-card').first().click();
  await page.getByRole('button',{name:'Edit Entry',exact:true}).click();
  await page.getByLabel('Brew Instructions',{exact:true}).fill('Edited synthetic espresso instructions');
  await page.getByRole('button',{name:'Save Changes',exact:true}).click();
  await page.getByRole('dialog',{name:'Edit entry',exact:true}).waitFor({state:'detached'});
  saved=await collection();assert.equal(saved.data.espresso[0].instructions,'Edited synthetic espresso instructions');assert.equal(saved.data.pourover[0].instructions,'Synthetic pour-over instructions');
  await page.locator('.bean-card').first().click();
  await page.getByRole('button',{name:'Delete',exact:true}).click();
  assert.equal((await collection()).data.espresso.length,1);
  await page.getByRole('button',{name:'Tap again to delete',exact:true}).click();
  await page.getByText('No beans logged yet.',{exact:true}).waitFor();
  saved=await collection();assert.equal(saved.data.espresso.length,0);assert.equal(saved.data.beans.length,1);assert.equal(saved.data.pourover.length,1);assert.equal(saved.receipts.length,1);assert.equal(saved.data.notes,'Synthetic notes retained');
  // Wait for the app's real mirror write to commit, then simulate primary-store
  // eviction only. Reload must recover this state without clobbering the mirror.
  await waitForAsync(page,async expected=>{
   const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('coffee-gazette',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
   const value=await new Promise((resolve,reject)=>{const r=db.transaction('kv').objectStore('kv').get('coffee-gazette-data-v3');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});db.close();return JSON.stringify(value)===expected;
  },JSON.stringify(saved));
  await page.evaluate(k=>localStorage.removeItem(k),storageKey);
  await page.reload();
  await page.waitForFunction(()=>JournalInbox.readCollection(localStorage).data.pourover?.length===1);
  assert.deepEqual(await collection(),saved);
  await page.getByRole('button',{name:'▲ Pour Over',exact:true}).click();
  await page.getByText('Synthetic renamed bean',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
  console.log('Coffee journal UI: manual create/unrated, shared-bean linking/edit, search, origin/altitude, per-method instructions, two-step delete, notes, receipt retention and IndexedDB eviction recovery passed');
  await context.close();
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
