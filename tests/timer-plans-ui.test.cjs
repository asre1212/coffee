// Synthetic data only. Test the compiled app through its public entry point.
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises'), http = require('node:http'), path = require('node:path');
const server = http.createServer(async(req,res) => {
  const name = new URL(req.url,'http://localhost').pathname.slice(1) || 'index.html';
  if (name.includes('..')) return res.writeHead(400).end();
  try {
    const bytes = await fs.readFile(path.join(__dirname,'..',name));
    res.setHeader('Content-Type',name.endsWith('.js')?'application/javascript':name.endsWith('.html')?'text/html':'text/css');
    res.end(bytes);
  } catch { res.writeHead(404).end(); }
});
(async () => {
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  try {
  const context = await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
  await context.route('https://fonts.**',r=>r.abort());
  const url = 'http://127.0.0.1:'+server.address().port+'/';
  const errors = [];
  let p;
  const open = async()=>{
    p = await context.newPage();
    p.setDefaultTimeout(9000);
    p.on('pageerror',error=>errors.push(error.message));
    await p.goto(url);
    await p.getByText('The Coffee Gazette',{exact:true}).waitFor();
    await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
  };
  const click = name=>p.getByRole('button',{name,exact:true}).click();
  const snapshot = ()=>p.evaluate(()=>JournalInbox.readCollection(localStorage).data);
  const shot = async name=>{
    if (process.env.BREW_SHOTS) await p.screenshot({path:path.join(process.env.BREW_SHOTS,name+'.png')});
  };
  const settings = ()=>click('Settings, export, and import');
  const upload = async obj=>{
    await p.locator('#import-file').setInputFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(obj))});
    await p.getByText(/Imported .*entr/).first().waitFor();
    await click('Close settings');
  };
  const bean = name=>p.locator('.bean-card').filter({hasText:name}).click();
  const direct = async (name,water)=>{
    await click(name);
    await p.locator('.running').waitFor();
    assert.equal(await p.locator('.plan').count(),0);
    assert.equal(await p.locator('.water-goal b:first-child').innerText(),water+' g');
    assert.equal(await p.getByRole('timer').innerText(),'2');
    await click('Cancel');
  };
  const fields = async (grams,pour,drain)=>{
    for (const [name,value] of Object.entries({grams,pour,drain})) await p.locator('[name='+name+']').fill(value);
  };
  await open();
  await settings();
  const recipe = 'Grind: 4.33, 19g, 201F water, 280g water by 1 min 40 sec, drain at 2 min 15 sec.';
  const records = ['Halo Beriti','Las Nubes','Kivu','Alto Verde','San José'].map((name,i)=>({
    id:i<2?'duplicate':'id'+i, name, roast:'light',rating:4.8-i/10,roaster:['Daybreak','Northline','Morrow'][i%3],
    countries:[['Ethiopia','Colombia','Rwanda','Peru','Guatemala'][i]],
    altitude:'1950',instructions:[recipe,'Grind: 12 clicks. Sweet finish.','300 g water by 2:00','','Alternate pours.'][i]
  }));
  // One shared bean, two brew methods, same imported entry ID. Their plans must stay separate.
  records[1].beanId = 'shared';
  records[1].id = 'shared-log';
  records[2].id = 'duplicate';
  const linked = {id:'shared-log',beanId:'shared',instructions:recipe,roast:'light'};
  const legacy = {water:345,pour:95,drain:130,source:'old-source'};
  linked.brewTimer = {version:1,manual:legacy};
  await upload({beans:[{id:'shared',name:'Las Nubes',roaster:'Northline',countries:['Colombia'],altitude:'1950'}],pourover:records,espresso:[linked],frenchpress:[linked],notes:'Keep notebook'});
  const checkLinked = async water=>{
    const journal = await snapshot();
    assert.equal(journal.pourover[1].beanId,journal.espresso[0].beanId);
    assert.equal(journal.pourover[1].id,journal.espresso[0].id);
    assert.equal(journal.pourover[1].brewTimer.manual.water,water);
    assert.equal(journal.espresso[0].brewTimer.automatic.water,280);
    for (const key of ['espresso','frenchpress']) {
      assert.deepEqual(journal[key][0].brewTimer.manual,legacy);
      assert.equal(journal[key][0].instructions,recipe);
    }
    assert.equal(journal.espresso[0].instructions,recipe);
    for (const name of ['◉ Espresso','▤ French Press']) {
      await click(name);
      await noTimer();
    }
    await click('▲ Pour Over');
    await direct('Timer for Las Nubes',water);
  };
  const noTimer = async () => {
    assert.equal(await p.locator('.timer-shortcut,.timer-preview,.timer-launch,.custom-timer,.brew-modal,[role=timer]').count(),0);
  };
  const data = await snapshot();
  for (const [width,height] of [[320,568],[890,626]]) {
    await p.setViewportSize({width,height});
    for (const [tab,label] of [['◉ Espresso','Espresso'],['▤ French Press','French Press']]) {
      await click(tab);
      await noTimer();
      await p.getByLabel('Search beans').fill('Nubes');
      await noTimer();
      await bean('Las Nubes');
      await noTimer();
      assert.equal(await p.locator('.detail-instructions-text').innerText(),recipe);
      await click('Edit Entry');
      await p.locator('#field-instructions').waitFor();
      await noTimer();
      await click('Cancel');
      await click(tab);
      await click('+ Log New Bean');
      await p.locator('#field-instructions').fill(recipe);
      await noTimer();
      await click('Cancel');
      for (const view of ['⊕ Origin','▲ Altitude']) {
        await click(view);
        const cards = p.locator('.origin-bean-card').filter({hasText:'Las Nubes'});
        assert.equal(await cards.count(),3);
        assert.equal(await cards.locator('.timer-shortcut').count(),1);
        assert.equal(await cards.filter({hasText:'Pour Over'}).locator('.timer-shortcut').count(),1);
        await click('← Back to '+label);
      }
    }
  }
  assert.deepEqual(await snapshot(),data);
  await click('▲ Pour Over');
  assert.equal(new Set(data.pourover.map(x=>x.id)).size,5);
  assert.equal(data.pourover[0].brewTimer.automatic.pour,100);
  await direct('Timer for Halo Beriti',280);
  await click('Timer for Kivu');
  assert.equal(await p.locator('[name=grams]').inputValue(),'300');
  assert.equal(await p.locator('[name=pour]').inputValue(),'2:00');
  await click('Cancel');
  await click('Timer for Las Nubes');
  await fields('310','1:40','1:15');
  await click('Save & start');
  await p.getByRole('alert').waitFor();
  assert.deepEqual(await snapshot(),data);
  await fields('310','1:40','2:30');
  await click('Save & start');
  await p.locator('.running').waitFor();
  await click('Cancel');
  assert.equal((await snapshot()).pourover[1].brewTimer.manual.drain,150);
  assert.equal((await snapshot()).pourover[1].instructions,records[1].instructions);
  await direct('Timer for Las Nubes',310);
  await p.close(); await context.setOffline(true); await open(); await noTimer(); await click('▲ Pour Over');
  await direct('Timer for Las Nubes',310);
  await direct('Timer for Halo Beriti',280);
  await checkLinked(310);
  await context.setOffline(false);
  await bean('Las Nubes');
  await click('Edit timer plan');
  assert.equal(await p.locator('[name=grams]').inputValue(),'310');
  await fields('320','1:50','2:40');
  await shot('edit-plan');
  await click('Save');
  await p.locator('.plan').waitFor({state:'detached'});
  await direct('Start timer',320);
  await click('← Back to Pour Over');
  await settings();
  const download=p.waitForEvent('download');
  await click('↓ Download Backup');
  const backup=JSON.parse(await fs.readFile(await (await download).path(),'utf8'));
  assert.equal(backup.pourover[1].brewTimer.manual.water,320);
  assert.equal(backup.pourover[0].brewTimer.automatic.drain,135);
  await click('Close settings');
  const editInstructions = async text=>{
    await click('Edit Entry');
    await p.locator('#field-instructions').fill(text);
    await click('Save Changes');
    await p.locator('#field-instructions').waitFor({state:'detached'});
  };
  await bean('Las Nubes');
  await editInstructions('350 g water by 1:55, drain at 2:45');
  await bean('Las Nubes');
  await direct('Start timer',350);
  await click('Edit timer plan');
  await p.getByRole('button',{name:/Use previous plan/}).click();
  assert.equal(await p.locator('[name=grams]').inputValue(),'320');
  await click('Cancel');
  await editInstructions('Changed. No explicit timings.');
  await bean('Las Nubes'); await click('Start timer'); await p.locator('.plan').waitFor();
  assert.equal(await p.locator('[name=grams]').inputValue(),'');
  await click('Cancel');
  await click('Delete'); await click('Tap again to delete');
  await p.getByRole('button',{name:'Timer for Las Nubes'}).waitFor({state:'detached'});
  assert.equal((await snapshot()).pourover.length,4);
  assert.equal((await snapshot()).espresso[0].brewTimer.automatic.water,280);
  await settings(); await upload(backup);
  await checkLinked(320);
  await direct('Timer for Las Nubes',320);
  await p.reload(); await click('▲ Pour Over');
  await direct('Timer for Las Nubes',320);
  assert.equal((await snapshot()).notes,'Keep notebook');
  // Exercise the auto-backup file reader with a portable envelope.
  const recovered = {...await snapshot(),assistantReceipts:[]};
  const digest = require('node:crypto').createHash('sha256').update(JSON.stringify(recovered)).digest('hex');
  const envelope = {format:'local-auto-backup',version:1,app:'coffee-gazette',
    savedAt:new Date().toISOString(),seq:1,folderToken:'synthetic-folder',digest,data:recovered};
  await settings();
  await upload({beans:[],pourover:[],espresso:[],frenchpress:[],notes:'Replacement'});
  await settings(); await click('Auto Backup');
  const panel = p.getByRole('dialog',{name:'Auto Backup',exact:true});
  p.once('dialog',dialog=>dialog.accept());
  await panel.locator('input[type=file]').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(envelope))});
  await panel.getByRole('status').filter({hasText:'Backup restored.'}).waitFor();
  await panel.getByRole('button',{name:'Close',exact:true}).click();
  await click('Close settings');
  await checkLinked(320);
  await context.setOffline(true); await p.reload(); await checkLinked(320); await context.setOffline(false);
  for(const [width,height] of [[280,600],[320,568],[390,844],[430,932],[466,678],[626,890],[890,626],[1280,820]]){
    await p.setViewportSize({width,height});
    await p.evaluate(()=>window.scrollTo(0,0));
    await shot('index-'+width);
    await bean('Halo Beriti');
    await shot('recipe-'+width);
    for (const size of ['','200%']) {
      await p.evaluate(size=>document.documentElement.style.fontSize=size,size);
      assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('html,.recipe-content,.recipe-top,.recipe-bottom,.timer-launch')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className)),[],width+' '+size);
      const rect=await p.locator('.timer-launch button').boundingBox();
      assert(rect.height>=44 && rect.y+rect.height<height);
    }
    await p.evaluate(()=>document.documentElement.style.fontSize='');
    await click('← Back to Pour Over');
  }
  assert.deepEqual(errors,[]);
  console.log('Plans passed: automatic, manual, duplicate IDs, partial fields, edits, prior values, offline reopen, delete, restore, eight layouts.');

  } finally { await browser.close(); server.close(); }
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
