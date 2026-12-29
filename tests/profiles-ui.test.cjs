// Synthetic manual journal workflows through the real app at a mobile viewport.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const storageKey='coffee-gazette-data-v3';
const server=http.createServer(async(req,res)=>{
 const relative=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
 if(relative.includes('..')){res.statusCode=400;return res.end();}
 try{const body=await fs.readFile(path.join(__dirname,'..',relative));res.setHeader('Content-Type',relative.endsWith('.js')?'application/javascript':relative.endsWith('.html')?'text/html':relative.endsWith('.css')?'text/css':'application/octet-stream');res.end(body);}catch{res.statusCode=404;res.end('Not found');}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try {
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  await context.route('https://fonts.**',r=>r.abort());
  const page=await context.newPage(), errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(6000);
  const entry={name:'Synthetic lot',roaster:'Test',rating:4.75,roast:'medium',caffeine:'decaf',instructions:'Cortado? Taste: citrus. Keep exactly.',countries:['Peru','Ethiopia'],altitude:'1,500–1,950'};
  const raw={espresso:[{...entry,id:'a'},{...entry,id:'b',altitude:'1200',drinkStyle:'americano'}],pourover:[{...entry,id:'c'}],frenchpress:[],notes:'Keep notebook'};
  const read=()=>page.evaluate(()=>JournalInbox.readCollection(localStorage).data);
  await page.addInitScript(({storageKey,raw})=>{
    if(!localStorage.getItem(storageKey)) localStorage.setItem(storageKey,JSON.stringify(raw));
  },{storageKey,raw});
  await page.goto('http://127.0.0.1:'+server.address().port+'/');
  const click=name=>page.getByRole('button',{name,exact:true}).click();
  const cards=page.locator('.bean-card');
  await click('Other / unset 1');
  assert.equal(await cards.count(),1);
  await cards.press('Enter');
  assert.equal(await page.locator('.timer-launch').count(),0);
  await click('Edit Entry');
  await page.selectOption('#drink-style','cortado');
  const fields={tastingNotes:'Apple, honey',sensoryProfile:'Bright, round',process:'Washed',varieties:'Mixed',lotNotes:'Rotating',sourceUrl:'https://example.org/lot'};
  for(const [key,value] of Object.entries(fields)) await page.fill('#field-'+key,value);
  await click('Save Changes');
  await page.locator('.modal-sheet').waitFor({state:'detached'});
  const saved=await read();
  assert.equal(saved.beans.length,3);
  assert.equal(saved.notes,raw.notes);
  for(const key of ['espresso','pourover','frenchpress']){
    assert.equal(saved[key].length,raw[key].length);
    saved[key].forEach(({beanId,drinkStyle,...row},i)=>{
      const {drinkStyle:old,...expected}=raw[key][i];
      assert.deepEqual(row,expected);
      assert.equal(drinkStyle,row.id==='a'?'cortado':old);
      const bean=saved.beans.find(b=>b.id===beanId);
      assert.equal(bean.altitude,row.altitude);
      assert.deepEqual(bean.countries,row.countries);
      for(const [field,value] of Object.entries(fields)) assert.equal(bean[field],row.id==='a'?value:undefined);
    });
  }
  await page.reload();
  await click('Americano 1');
  assert.equal(await cards.getAttribute('data-entry-id'),'b');
  await click('Cortado 1');
  await page.fill('.search-input','round');
  assert.equal(await cards.getAttribute('data-entry-id'),'a');
  await cards.click();
  const profile=page.locator('.bean-profile');
  assert.match(await profile.innerText(),/1,500–1,950 m \(4,921–6,398 ft\)/);
  assert.equal(await profile.locator('a').getAttribute('href'),fields.sourceUrl);
  for(const width of [320,390,540,720,1114]){
    await page.setViewportSize({width,height:740});
    assert.ok(await profile.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && document.documentElement.scrollWidth<=innerWidth+1));
  }
  await page.reload();
  await click('Settings, export, and import');
  const ready=page.waitForEvent('download');
  await click('↓ Download Backup');
  const backup=JSON.parse(await fs.readFile(await (await ready).path(),'utf8'));
  const upload=(id,data)=>page.locator(id).setInputFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
  await upload('#import-file',backup);
  await page.getByText('Imported 3 entries successfully.').waitFor();
  assert.deepEqual(await read(),saved);
  backup.beans.find(b=>b.id===saved.espresso[0].beanId).process='Do not replace';
  backup.beans.find(b=>b.id===saved.espresso[1].beanId).process='Natural';
  backup.espresso=[];
  backup.notes='';
  await upload('#profile-file',backup);
  await page.getByText('Profiles updated: 1').waitFor();
  saved.beans.find(b=>b.id===saved.espresso[1].beanId).process='Natural';
  assert.deepEqual(await read(),saved);
  await upload('#profile-file',backup);
  await page.getByText(/No missing details/).waitFor();
  assert.deepEqual(await read(),saved);
  assert.deepEqual(errors,[]);
  console.log('Bean profiles, legacy records, drinks and additive import passed');
 } finally {await browser.close();server.close();}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
