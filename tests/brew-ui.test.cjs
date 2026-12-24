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
    const p = await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',serviceWorkers:'block'});
    const errors = [];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('https://fonts.**',r=>r.abort());
    const recipe = 'Grind: 4.33, 19g, 201F water.\n280g water by 1 min 40 sec, drain at 2 min 15 sec.\nSweet and bright.';
    const beans = ['Halo Beriti','Las Nubes','Kivu','Alto Verde','Serra Azul','San José'].map((name,i)=>({
      id:'example'+i, name, roaster:['Daybreak','Northline','Morrow'][i%3],
      countries:[['Ethiopia','Colombia','Rwanda','Peru','Brazil','Guatemala'][i]],
      roast:'light', rating:4.75-i/10, altitude:'1950', caffeine:'caffeine', instructions:i?'Bloom with 50 g. Add another 200 g.':recipe
    }));
    beans[2].instructions = "";
    delete beans[3].instructions;
    beans[3].brewInstructions = recipe;
    beans[4].name = "Long coffee name ".repeat(12);
    beans[4].instructions = recipe;
    beans[5].instructions = "Grind: 17 clicks, 300g water";
    await p.addInitScript(beans=>{
      const data = {beans:[],espresso:[],pourover:beans,frenchpress:[],notes:''};
      localStorage.setItem('coffee-gazette-data-v3',JSON.stringify({format:'assistant-local-collection',version:1,data,receipts:[]}));
    },beans);
    await p.goto('http://127.0.0.1:'+server.address().port+'/');
    const click = name=>p.getByRole('button',{name,exact:true}).click();
    const shot = async name=>{ if(process.env.BREW_SHOTS) await p.screenshot({path:path.join(process.env.BREW_SHOTS,name+'.png')}); };
    const journal = ()=>p.evaluate(()=>localStorage.getItem('coffee-gazette-data-v3'));
    await click('▲ Pour Over');
    const cards = p.locator('.bean-card');
    await cards.first().waitFor();
    const before = await journal();
    for (const [width,height] of [[948,667],[890,626],[626,890],[390,844]]) {
      await p.setViewportSize({width,height});
      await cards.first().click();
      const layout = await p.evaluate(()=>{
        const box = selector=>document.querySelector(selector).getBoundingClientRect();
        const index = box('.recipe-index button'), launch = box('.timer-launch');
        return {
          gap:launch.left-index.right, inset:index.left, right:innerWidth-launch.right,
          editClearance:innerWidth-box('.recipe-nav button:last-child').right,
          instructions:box('.detail-instructions-text').bottom,
          launchText:document.querySelector('.timer-launch').innerText.trim()
        };
      });
      assert.equal(layout.launchText,'Start timer');
      assert(layout.instructions < height);
      if (width>=740) {
        assert(layout.gap>=16 && layout.gap<=32);
        assert(layout.inset>=24 && Math.abs(layout.inset-layout.right)<1);
        assert(layout.editClearance>=88);
      }
      await click('← Back to Pour Over');
    }
    // Old rows, alternate import headings, partial text, and long beans all
    // expose the same action without scrolling or opening the keyboard.
    for (const [width,height] of [[320,568],[390,844],[466,678],[890,626],[626,890]]) {
      await p.setViewportSize({width,height});
      for (let i=0; i<beans.length; i++) {
        await cards.nth(i).click();
        const launch = p.getByRole('button',{name:'Start timer',exact:true});
        assert.equal(await launch.count(),1);
        assert.equal(await p.evaluate(()=>document.activeElement.tagName),'H1');
        for (const size of ['','200%']) {
          await p.evaluate(size=>document.documentElement.style.fontSize=size,size);
          const visible = await launch.evaluate(el=>{
            const r=el.getBoundingClientRect();
            return r.top>=0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth
              && document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el;
          });
          assert(visible,JSON.stringify({width,height,i,size}));
        }
        await p.evaluate(()=>document.documentElement.style.fontSize='');
        await launch.click();
        await p.locator(i===0 || i===3 || i===4 ? '.running' : '.plan').waitFor();
        await click('Cancel');
        await click('← Back to Pour Over');
      }
    }
    await p.setViewportSize({width:390,height:844});
    await click('Timer for Halo Beriti');
    await p.locator('.running').waitFor();
    await click('Cancel');
    await click('Timer for Las Nubes');
    await p.locator('.plan').waitFor();
    await click('Cancel');
    assert.equal(await journal(),before);
    for (const name of ['⊕ Origin','▲ Altitude']) {
      await click(name);
      await click('Timer for Halo Beriti');
      await p.locator('.running').waitFor();
      await click('Cancel');
      await click('← Back to Pour Over');
    }
    await p.evaluate(()=>scrollTo(0,0));
    await shot('list');
    await cards.first().click();
    assert.equal(await p.locator('.detail-instructions-text').textContent(),recipe);
    assert.equal(await p.evaluate(()=>document.activeElement.tagName),'H1');
    await shot('recipe');
    const fit = async()=>assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('.recipe-content,.recipe-top,.recipe-bottom,.running,.brew-modal,.timer-controls,.clock-face,html')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className)),[]);
    for (const [width,height] of [[280,600],[320,568],[890,626],[626,890],[390,844]]) {
      await p.setViewportSize({width,height});
      await fit();
      await shot('sheet-'+width);
      await click('Larger recipe text');
      await fit();
      await click('Larger recipe text');
    }
    await p.clock.install({time:new Date('2025-01-01T00:00:00Z')});
    await p.clock.pauseAt(new Date('2025-01-01T00:01:00Z'));
    const check = async(stage,time)=>{
      assert.equal(await p.getByRole('status').textContent(),stage);
      assert.equal(await p.getByRole('timer').textContent(),time);
    };
    await click('Start timer');
    const grams = async g => assert.equal(await p.locator('.timer-controls h3').textContent(),g+' g');
    await check('Get ready','2'); await grams(0);
    await shot('ready');
    await p.clock.fastForward(1000); await check('Get ready','1');
    await p.clock.fastForward(1000); await check('Pour','1:40'); await grams(0);
    await p.clock.fastForward(30000); await check('Pour','1:10'); await grams(84);
    await shot('pour');
    await click('Pause');
    await p.clock.fastForward(20000); await check('Paused · Pour','1:10'); await grams(84);
    await click('Resume');
    await p.clock.fastForward(20000); await grams(140);
    await p.clock.fastForward(50000); await check('Done pouring','0:35'); await grams(280);
    assert.equal(await p.locator('.draining h2').evaluate(e=>getComputedStyle(e).animationName),'none');
    await shot('drain');
    for (const [width,height] of [[280,600],[320,568],[890,626],[626,890],[390,844]]) {
      await p.setViewportSize({width,height}); await fit(); await shot('timer-'+width);
      await p.evaluate(()=>document.documentElement.style.fontSize='200%'); await fit();
      await p.evaluate(()=>document.documentElement.style.fontSize='');
    }
    await p.clock.fastForward(35000); await check('Brew complete','2:15'); await grams(280);
    await shot('complete');
    await click('Restart'); await check('Get ready','2'); await grams(0);
    await p.clock.setSystemTime(new Date('2025-01-01T00:05:24Z'));
    await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    await check('Done pouring','0:30'); await grams(280);
    await click('Cancel');
    assert.equal(await p.locator('dialog[open]').count(),0);
    await click('← Back to Pour Over'); await cards.nth(1).click();
    await click('Start timer');
    for (const [name,value] of [['grams','280'],['pour','1:00'],['drain','0:40']]) await p.locator('[name='+name+']').fill(value);
    const startManual = () => p.getByRole('dialog').getByRole('button',{name:'Save & start'}).click();
    await startManual(); await p.getByRole('alert').waitFor();
    await p.locator('[name=drain]').fill('2:00'); await startManual();
    await check('Get ready','2');
    await p.clock.fastForward(2000); await check('Pour','1:00');
    for (let second=1; second<60; second++) {
      await p.clock.fastForward(1000);
      await check('Pour','0:'+String(60-second).padStart(2,'0'));
      await grams(Math.round(280*second/60));
    }
    await p.clock.fastForward(1000); await check('Done pouring','1:00'); await grams(280);
    await p.clock.fastForward(60000); await check('Brew complete','2:00');
    await p.keyboard.press('Escape');
    await p.locator('dialog').waitFor({state:'detached'});
    const stored = JSON.parse(await journal());
    const row = (stored.data || stored).pourover[1];
    assert.equal(row.brewTimer.manual.water,280);
    delete row.brewTimer;
    assert.deepEqual(stored,JSON.parse(before));
    await click('Start timer');
    await check('Get ready','2');
    await click('Cancel');
    await click('← Back to Pour Over');
    await click('+ Log New Bean');
    await p.getByLabel('Bean Name',{exact:true}).fill('Synthetic timed coffee');
    await p.locator('#field-instructions').fill('Pour 60g by 10s, bloom until 30s, then add 220g by 1:40, drain at 2:15');
    assert.match(await p.locator('.timer-preview').innerText(),/280 g by 1:40 · Drain by 2:15/);
    await click('Log Bean');
    await p.locator('.bean-card').filter({hasText:'Synthetic timed coffee'}).click();
    await click('Start timer');
    await check('Get ready','2');
    await p.clock.fastForward(12000); await check('Hold','0:20'); await grams(60);
    await p.clock.fastForward(10000); await grams(60);
    await p.clock.fastForward(45000); await check('Pour','0:35'); await grams(170);
    await click('Cancel');
    assert.deepEqual(errors,[]);
    console.log('Read-only selection, layouts, countdown, pause, restart, resume after missed ticks, manual fallback and cancel passed.');
  } finally { await browser.close(); server.close(); }
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
