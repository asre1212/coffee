// Defensive compatibility checks through the owned app's settings and file UI.
// All journals/files are synthetic and remain on the local test server/browser.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const key='coffee-gazette-data-v3';
const receipt={id:'123e4567-e89b-42d3-a456-426614174000',path:'inbox/123e4567-e89b-42d3-a456-426614174000.json',sha:'a'.repeat(40),acceptedAt:1700000000000};
const data={notes:'Synthetic notebook',beans:[{id:'fixture-bean',name:'Synthetic bean',roaster:'Fixture roaster',countries:['Peru'],altitude:'1800'}],espresso:[{id:'fixture-brew',beanId:'fixture-bean',rating:3.5,roast:'light',caffeine:'decaf',instructions:'Synthetic instructions'}],pourover:[],frenchpress:[],assistantReceipts:[receipt],fixtureMetadata:'Hash the original serialized payload before normalization'};
const envelope={format:'local-auto-backup',version:1,app:'coffee-gazette',savedAt:'2026-12-08T00:00:00.000Z',seq:1,folderToken:'synthetic-folder',digest:createHash('sha256').update(JSON.stringify(data)).digest('hex'),data};
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost'),relative=url.pathname==='/'?'index.html':url.pathname.slice(1);
  if(relative.includes('..')){res.statusCode=400;return res.end();}
  try{const body=await fs.readFile(path.join(__dirname,'..',relative));res.setHeader('Content-Type',relative.endsWith('.js')?'application/javascript':relative.endsWith('.html')?'text/html':relative.endsWith('.css')?'text/css':'application/octet-stream');res.end(body);}catch{res.statusCode=404;res.end('Not found');}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  await context.route('https://fonts.**',r=>r.abort());
  await context.addInitScript(()=>{
    // Model Safari/manual recovery: no configured or reconnectable folder.
    window.showDirectoryPicker=undefined;
    window.__journalWrites=[];window.__idbWrites=[];
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){if(k==='coffee-gazette-data-v3')window.__journalWrites.push(k);return set.call(this,k,v);};
    const put=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(...args){window.__idbWrites.push(this.name);return put.apply(this,args);};
  });
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  let confirmations=0,accept=true;
  page.on('dialog',async d=>{confirmations++;if(accept)await d.accept();else await d.dismiss();});
  await page.goto('http://127.0.0.1:'+server.address().port+'/');
  await page.getByRole('button',{name:'Settings, export, and import'}).click();
  await page.getByRole('button',{name:'Auto Backup',exact:true}).click();
  const panel=page.getByRole('dialog',{name:'Auto Backup',exact:true});
  await panel.locator('input[type=file]').waitFor({state:'attached'});
  const upload=async value=>panel.locator('input[type=file]').setInputFiles({name:'synthetic-backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});
  const snapshot=()=>page.evaluate(k=>localStorage.getItem(k),key);
  // Valid current envelope: additional raw fields are covered by the digest,
  // even though the Coffee adapter intentionally normalizes them away.
  await upload(envelope);
  await panel.getByRole('status').filter({hasText:'Backup restored.'}).waitFor();
  let collection=await page.evaluate(()=>JournalInbox.readCollection(localStorage));
  assert.equal(collection.data.notes,data.notes);assert.equal(collection.data.espresso[0].rating,3.5);assert.equal(collection.receipts.length,1);assert.equal(collection.data.fixtureMetadata,undefined);
  assert.equal(confirmations,1);
  const saved=await snapshot();
  // Cancel is also a no-write path, even for a completely valid file.
  accept=false;await page.evaluate(()=>{window.__journalWrites=[];window.__idbWrites=[];});
  await upload({...envelope,seq:2});
  await page.waitForFunction(()=>window.__journalWrites.length===0);
  assert.equal(confirmations,2);assert.equal(await snapshot(),saved);accept=true;
  for(const digest of ['0'.repeat(64),'short',null,7,undefined]){
    const beforeConfirm=confirmations;
    await page.evaluate(()=>{window.__journalWrites=[];window.__idbWrites=[];});
    await upload({...envelope,digest});
    await panel.getByRole('status').filter({hasText:/verification|verify/i}).waitFor();
    assert.equal(await snapshot(),saved);assert.equal(confirmations,beforeConfirm);
    assert.deepEqual(await page.evaluate(()=>[window.__journalWrites,window.__idbWrites]),[[],[]]);
  }
  const invalidData={...data,assistantReceipts:[{...receipt,sha:'invalid'}]};
  const invalidCases=[
    [{...envelope,app:'different-journal'},'Not an Auto Backup'],
    [{...envelope,version:2},'Not an Auto Backup'],
    [{...envelope,data:invalidData,digest:createHash('sha256').update(JSON.stringify(invalidData)).digest('hex')},'Invalid delivery receipt'],
  ];
  for(const [item,message] of invalidCases){
    const beforeConfirm=confirmations;
    await page.evaluate(()=>{window.__journalWrites=[];window.__idbWrites=[];});
    await upload(item);
    await panel.getByRole('status').filter({hasText:message}).waitFor();
    assert.equal(await snapshot(),saved);assert.equal(confirmations,beforeConfirm);
    assert.deepEqual(await page.evaluate(()=>[window.__journalWrites,window.__idbWrites]),[[],[]]);
  }
  assert.equal((await page.evaluate(()=>indexedDB.databases())).some(d=>d.name==='journal-external-folder-v1'),false);
  await panel.getByRole('button',{name:'Close',exact:true}).click();
  // Manual export remains an ordinary v3 file containing receipts, with no
  // automatic envelope/digest requirement on the native import route.
  const downloadEvent=page.waitForEvent('download');
  await page.getByRole('button',{name:'↓ Download Backup',exact:true}).click();
  const download=await downloadEvent,manual=JSON.parse(await fs.readFile(await download.path(),'utf8'));
  assert.equal(manual._app,'coffee-gazette');assert.equal(manual._version,3);assert.equal(manual.assistantReceipts.length,1);assert.equal(manual.digest,undefined);
  await page.locator('#import-file').setInputFiles({name:'manual.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(manual))});
  await page.getByText('Imported 1 entry successfully.',{exact:true}).waitFor();
  // Supported raw legacy layout, without beans or automatic-backup metadata.
  const legacy={espresso:[{id:'legacy-entry',name:'Synthetic legacy bean',roaster:'Legacy fixture',rating:4,countries:['Peru'],instructions:'Keep legacy instructions'}],pourover:[],frenchpress:[],notes:'Legacy notes'};
  await page.locator('#import-file').setInputFiles({name:'legacy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(legacy))});
  await page.waitForFunction(()=>JournalInbox.readCollection(localStorage).data.notes==='Legacy notes');
  collection=await page.evaluate(()=>JournalInbox.readCollection(localStorage));
  assert.equal(collection.data.beans[0].name,'Synthetic legacy bean');assert.equal(collection.data.espresso[0].instructions,'Keep legacy instructions');assert.equal(collection.receipts.length,1);
  const spreadsheetEvent=page.waitForEvent('download');
  await page.getByRole('button',{name:'↓ Download Spreadsheet',exact:true}).click();
  const spreadsheet=await spreadsheetEvent;
  const XLSX=require('../vendor/xlsx.full.min.js');
  const workbook=XLSX.read(await fs.readFile(await spreadsheet.path()),{type:'buffer'});
  assert.deepEqual(workbook.SheetNames,['All Beans','Pour Over','Espresso','French Press']);
  const rows=XLSX.utils.sheet_to_json(workbook.Sheets['All Beans']);
  assert.equal(rows.length,1);assert.equal(rows[0]['Bean Name'],'Synthetic legacy bean');assert.equal(rows[0]['Rating'],4);
  assert.deepEqual(errors,[]);
  console.log('Coffee backup UI: valid raw-payload digest/manual restore without folder, cancel, invalid/missing digest no writes/confirmation, metadata/receipt validation, v3 Files export/import, legacy import, real XLSX download/content, and receipt retention passed');
  await context.close();
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
