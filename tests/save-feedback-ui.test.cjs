// Local synthetic persistence faults through the user's entry/note controls.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const key='coffee-gazette-data-v3';
const receipt={id:'123e4567-e89b-42d3-a456-426614174002',path:'inbox/123e4567-e89b-42d3-a456-426614174002.json',sha:'c'.repeat(40),acceptedAt:1700000000000};
const fixture={format:'assistant-local-collection',version:1,data:{beans:[{id:'fixture-bean',name:'Synthetic saved bean',roaster:'Fixture roaster',countries:[],altitude:''}],espresso:[{id:'fixture-entry',beanId:'fixture-bean',rating:4,roast:'light',caffeine:'decaf',instructions:'Saved instructions',photo:'synthetic-photo-data',fixtureMetadata:{keep:true}}],pourover:[],frenchpress:[],notes:'Saved notes'},receipts:[receipt]};
const server=http.createServer(async(req,res)=>{
 const relative=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(relative.includes('..')){res.statusCode=400;return res.end();}
 try{const body=await fs.readFile(path.join(__dirname,'..',relative));res.setHeader('Content-Type',relative.endsWith('.js')?'application/javascript':relative.endsWith('.html')?'text/html':relative.endsWith('.css')?'text/css':'application/octet-stream');res.end(body);}catch{res.statusCode=404;res.end('Not found');}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});await context.route('https://fonts.**',r=>r.abort());
  await context.addInitScript(({key,fixture})=>{
   window.showDirectoryPicker=undefined;window.__failPrimary=sessionStorage.getItem('mirror-recovery')==='yes';window.__failMirror=false;window.__mirrorDelays=[];window.__mirrorNotes=[];
   if(!localStorage.getItem(key)&&!sessionStorage.getItem('mirror-recovery'))localStorage.setItem(key,JSON.stringify(fixture));
   const set=Storage.prototype.setItem;
   Storage.prototype.setItem=function(k,v){if(k===key&&window.__failPrimary)throw new DOMException('Synthetic storage quota failure','QuotaExceededError');return set.call(this,k,v);};
   const put=IDBObjectStore.prototype.put;
   IDBObjectStore.prototype.put=function(value,...args){if(this.transaction.db.name==='coffee-gazette'&&this.name==='kv'){if(window.__failMirror)throw new DOMException('Synthetic mirror failure','QuotaExceededError');window.__mirrorNotes.push(value.data?.notes??value.notes);}return put.call(this,value,...args);};
   const open=indexedDB.open.bind(indexedDB);
   indexedDB.open=(name,...args)=>{
    const request=open(name,...args);if(name!=='coffee-gazette')return request;
    const delay=window.__mirrorDelays.shift()||0;
    return new Proxy(request,{get:(target,p)=>Reflect.get(target,p,target),set(target,p,value){target[p]=p==='onsuccess'&&delay?event=>setTimeout(()=>value.call(target,event),delay):value;return true;}});
   };
  },{key,fixture});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port+'/');
  const saved=()=>page.evaluate(()=>JournalInbox.readCollection(localStorage));
  const mirror=()=>page.evaluate(async()=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('coffee-gazette',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});const value=await new Promise((resolve,reject)=>{const r=db.transaction('kv').objectStore('kv').get('coffee-gazette-data-v3');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});db.close();return value;});
  await page.waitForFunction(()=>window.__mirrorNotes.includes('Saved notes'));
  const original=await saved();assert.deepEqual(await mirror(),original);
  await page.locator('.bean-card').click();await page.getByRole('button',{name:'Edit Entry',exact:true}).click();
  await page.getByLabel('Brew Instructions',{exact:true}).fill('Unsaved synthetic draft');await page.evaluate(()=>window.__failPrimary=true);
  await page.getByRole('button',{name:'Save Changes',exact:true}).click();
  assert.equal(await page.getByRole('dialog',{name:'Edit entry',exact:true}).count(),1,'failed save keeps the edit draft open');
  await page.getByRole('alert').filter({hasText:/couldn't be saved/i}).waitFor();
  assert.equal(await page.getByLabel('Brew Instructions',{exact:true}).inputValue(),'Unsaved synthetic draft');assert.deepEqual(await saved(),original);assert.deepEqual(await mirror(),original);
  await page.evaluate(()=>window.__failPrimary=false);await page.getByRole('button',{name:'Retry saving',exact:true}).click();
  await page.getByRole('dialog',{name:'Edit entry',exact:true}).waitFor({state:'detached'});
  await page.waitForFunction(()=>JournalInbox.readCollection(localStorage).data.espresso[0].instructions==='Unsaved synthetic draft');
  let current=await saved();assert.equal(current.data.espresso[0].photo,'synthetic-photo-data');assert.deepEqual(current.data.espresso[0].fixtureMetadata,{keep:true});assert.equal(current.receipts.length,1);
  const beforeNew=await saved();await page.getByRole('button',{name:'+ Log New Bean',exact:true}).click();await page.getByLabel('Bean Name',{exact:true}).fill('Synthetic unsaved new bean');await page.evaluate(()=>window.__failPrimary=true);await page.getByRole('button',{name:'Log Bean',exact:true}).click();
  await page.getByRole('dialog',{name:'New entry',exact:true}).waitFor();await page.getByRole('alert').filter({hasText:/couldn't be saved/i}).waitFor();assert.equal(await page.getByLabel('Bean Name',{exact:true}).inputValue(),'Synthetic unsaved new bean');assert.deepEqual(await saved(),beforeNew);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.evaluate(()=>window.__failPrimary=false);await page.getByRole('button',{name:'Cancel',exact:true}).click();await page.getByRole('button',{name:'Retry saving',exact:true}).click();await page.getByRole('alert').waitFor({state:'detached'});assert.deepEqual(await saved(),beforeNew);
  await page.locator('.bean-card').click();await page.evaluate(()=>window.__failPrimary=true);await page.getByRole('button',{name:'Delete',exact:true}).click();await page.getByRole('button',{name:'Tap again to delete',exact:true}).click();await page.getByRole('alert').filter({hasText:/couldn't be saved/i}).waitFor();
  assert.equal((await saved()).data.espresso.length,1);await page.getByRole('button',{name:'Edit Entry',exact:true}).waitFor();
  await page.evaluate(()=>window.__failPrimary=false);await page.getByRole('button',{name:'← Back to Espresso',exact:true}).click();
  await page.getByRole('button',{name:/Notes & Bookmarks/}).click();const notes=page.getByPlaceholder('Places to buy from, shop hours, ratios you want to remember…');
  current=await saved();await page.evaluate(()=>window.__failPrimary=true);await notes.fill('Unsaved synthetic notes');
  await page.getByRole('alert').filter({hasText:/couldn't be saved/i}).waitFor();assert.equal(await notes.inputValue(),'Unsaved synthetic notes');assert.deepEqual(await saved(),current);
  await page.getByRole('button',{name:'Settings, export, and import'}).click();const draftDownloadEvent=page.waitForEvent('download');await page.getByRole('button',{name:'↓ Download Backup',exact:true}).click();const draftDownload=await draftDownloadEvent;
  const draftBackup=JSON.parse(await fs.readFile(await draftDownload.path(),'utf8'));assert.equal(draftBackup.notes,'Unsaved synthetic notes');assert.equal(draftBackup.assistantReceipts.length,1);assert.equal(draftBackup.espresso[0].photo,'synthetic-photo-data');await page.getByRole('button',{name:'Close settings',exact:true}).click();
  await page.evaluate(()=>window.__failPrimary=false);await page.getByRole('button',{name:'Retry saving',exact:true}).click();await page.waitForFunction(()=>JournalInbox.readCollection(localStorage).data.notes==='Unsaved synthetic notes');
  await page.evaluate(()=>window.__failMirror=true);await notes.fill('Primary saved, mirror pending');
  await page.getByRole('alert').filter({hasText:/recovery copy/i}).waitFor();assert.equal((await saved()).data.notes,'Primary saved, mirror pending');assert.notEqual((await mirror()).data.notes,'Primary saved, mirror pending');
  await page.evaluate(()=>window.__failMirror=false);await page.getByRole('button',{name:'Retry saving',exact:true}).click();await page.getByRole('alert').waitFor({state:'detached'});
  assert.deepEqual(await mirror(),await saved());
  await page.evaluate(()=>{window.__mirrorDelays=[180,0];window.__mirrorNotes=[];});
  await notes.fill('First rapid edit');await page.waitForFunction(()=>JournalInbox.readCollection(localStorage).data.notes==='First rapid edit');await notes.fill('Latest rapid edit');
  await page.waitForFunction(()=>window.__mirrorNotes.includes('Latest rapid edit'));
  assert.equal((await mirror()).data.notes,'Latest rapid edit');assert.deepEqual(await mirror(),await saved());assert.equal((await saved()).receipts.length,1);assert.deepEqual(errors,[]);
  const recovered=await saved();
  await page.evaluate(k=>{sessionStorage.setItem('mirror-recovery','yes');localStorage.removeItem(k);},key);await page.reload();
  await page.locator('.bean-card').waitFor();await page.getByRole('alert').filter({hasText:/couldn't be saved/i}).waitFor();
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);assert.deepEqual(await mirror(),recovered);
  await page.getByRole('button',{name:'Settings, export, and import'}).click();
  assert.equal(await page.locator('.assistant-inbox').count(),0,'delivery waits until recovered journal and receipts are committed');
  const downloadEvent=page.waitForEvent('download');await page.getByRole('button',{name:'↓ Download Backup',exact:true}).click();const download=await downloadEvent;
  const exported=JSON.parse(await fs.readFile(await download.path(),'utf8'));assert.equal(exported.assistantReceipts.length,1);assert.equal(exported.notes,'Latest rapid edit');assert.equal(exported.espresso[0].photo,'synthetic-photo-data');
  await page.getByRole('button',{name:'Close settings',exact:true}).click();await page.evaluate(()=>window.__failPrimary=false);await page.getByRole('button',{name:'Retry saving',exact:true}).click();
  await page.getByRole('alert').waitFor({state:'detached'});assert.deepEqual(await saved(),recovered);assert.deepEqual(await mirror(),recovered);
  await page.getByRole('button',{name:'Settings, export, and import'}).click();await page.locator('.assistant-inbox').waitFor();
  assert.deepEqual(errors,[]);
  console.log('Coffee save UI: primary failure retains form draft/previous journal/mirror; retry preserves photo/metadata/receipts; delete failure stays visible; notes remain recoverable; mirror failure warns/retries; delayed rapid mirrors finish at latest edit; blocked primary recovery retains mirror/photo/receipts and exports safely before retry');await context.close();
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
