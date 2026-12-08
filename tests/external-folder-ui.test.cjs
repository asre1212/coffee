// Owned app UI with an in-memory synthetic external-folder boundary. Journal
// IndexedDB is real; only permission-handle persistence is simulated because
// headless Chromium cannot operate the native directory picker interactively.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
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
  await context.addInitScript(()=>{
   const files=window.__folderFiles=new Map(),configs=new Map();
   window.__folderWrites=0;window.__permission='granted';
   window.__folderConfigKeys=()=>Array.from(configs.values()).map(c=>Object.keys(c).sort());
   const folder={name:'Synthetic external folder',queryPermission:async()=>window.__permission,requestPermission:async()=>window.__permission,isSameEntry:async()=>true,
    async getFileHandle(name,options={}){
     if(!files.has(name)&&!options.create)throw new DOMException('No fixture file','NotFoundError');
     return {async getFile(){const text=files.get(name)||'';return {size:new Blob([text]).size,text:async()=>text};},async createWritable(){let value;return {write:async text=>value=text,close:async()=>{files.set(name,value);window.__folderWrites++;},abort:async()=>{}};}};
    }};
   window.showDirectoryPicker=async()=>folder;
   const open=indexedDB.open.bind(indexedDB);
   indexedDB.open=(name,...args)=>{
    if(name!=='journal-external-folder-v1')return open(name,...args);
    const request={result:{close(){},transaction(){
      const tx={objectStore:()=>({get:key=>({result:configs.get(key)}),put:(value,key)=>{configs.set(key,value);return {result:key};},delete:key=>{configs.delete(key);return {result:undefined};}})};
      setTimeout(()=>tx.oncomplete?.(),0);return tx;
    }}};
    queueMicrotask(()=>request.onsuccess?.());return request;
   };
  });
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.goto('http://127.0.0.1:'+server.address().port+'/');
  const open=async()=>{await page.getByRole('button',{name:'Settings, export, and import'}).click();await page.getByRole('button',{name:'Auto Backup',exact:true}).click();};
  const panel=page.getByRole('dialog',{name:'Auto Backup',exact:true});
  const close=async()=>{await panel.getByRole('button',{name:'Close',exact:true}).click();await page.getByRole('button',{name:'Close settings',exact:true}).click();};
  await open();await panel.getByRole('button',{name:'Choose backup folder',exact:true}).click();
  await panel.getByRole('status').filter({hasText:'Backup saved to the selected folder.'}).waitFor();
  assert.equal(await page.evaluate(()=>window.__folderFiles.size),1);
  await close();await page.getByRole('button',{name:/Notes & Bookmarks/}).click();
  await page.getByPlaceholder('Places to buy from, shop hours, ratios you want to remember…').fill('Synthetic second version');
  await page.waitForFunction(()=>window.__folderFiles.size===2&&window.__folderWrites===2);
  const files=await page.evaluate(()=>Array.from(window.__folderFiles.values()));
  for(const raw of files){const item=JSON.parse(raw);assert.equal(item.digest,createHash('sha256').update(JSON.stringify(item.data)).digest('hex'));}
  await open();await panel.getByRole('button',{name:'Restore previous',exact:true}).click();
  await panel.getByRole('status').filter({hasText:/restored|saved/}).waitFor();
  await page.waitForFunction(()=>JournalInbox.readCollection(localStorage).data.notes==='');
  await panel.getByRole('button',{name:'Pause Auto Backup',exact:true}).click();
  await panel.getByRole('status').filter({hasText:'Paused; existing files were not changed.'}).waitFor();
  const writes=await page.evaluate(()=>window.__folderWrites);await close();
  await page.getByPlaceholder('Places to buy from, shop hours, ratios you want to remember…').fill('Synthetic paused edit');
  await page.waitForFunction(()=>JournalInbox.readCollection(localStorage).data.notes==='Synthetic paused edit');
  assert.equal(await page.evaluate(()=>window.__folderWrites),writes);
  await open();await panel.getByRole('button',{name:'Reconnect or resume folder',exact:true}).click();
  await page.waitForFunction(previous=>window.__folderWrites>previous,writes);
  assert.equal(await page.evaluate(()=>window.__folderFiles.size),2);
  // The real helper persists permission configuration, not backup payloads.
  assert.deepEqual(await page.evaluate(()=>window.__folderConfigKeys()),[['enabled','handle','token']]);
  assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage)),['coffee-gazette-data-v3']);
  assert.deepEqual(errors,[]);
  console.log('Coffee external-folder UI: synthetic selected-folder writes, valid two-slot digests, configured-slot restore, pause/no writes, resume and two-version retention passed (folder boundary mocked)');
  await context.close();
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
