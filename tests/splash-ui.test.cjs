// No-splash startup regression through the actual local app entry point.
// The standalone signal is emulated; this does not test a physical installed PWA.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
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
  for(const standalone of [false,true])for(const reducedMotion of ['no-preference','reduce']){
   const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion});
   await context.route('https://fonts.**',r=>r.abort());
   await context.addInitScript(value=>{
    Object.defineProperty(navigator,'standalone',{value});window.__splashSeen=false;
    new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)if(node.nodeType===1&&(node.id==='seasonal-splash'||node.querySelector?.('#seasonal-splash')))window.__splashSeen=true;}).observe(document,{childList:true,subtree:true});
   },standalone);
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port+'/');
   assert.equal(await page.locator('#seasonal-splash,#seasonal-splash-styles,#seasonal-splash-script').count(),0);
   await page.getByRole('button',{name:'+ Log New Bean',exact:true}).click();await page.getByLabel('Bean Name',{exact:true}).fill('Synthetic direct-start bean');await page.getByRole('button',{name:'Log Bean',exact:true}).click();await page.getByRole('dialog',{name:'New entry',exact:true}).waitFor({state:'detached'});await page.getByText('Synthetic direct-start bean',{exact:true}).waitFor();assert.equal(await page.evaluate(()=>window.__splashSeen),false);
   await page.reload();await page.getByText('Synthetic direct-start bean',{exact:true}).waitFor();assert.equal(await page.evaluate(()=>window.__splashSeen),false);assert.equal(await page.locator('#seasonal-splash,#seasonal-splash-styles,#seasonal-splash-script').count(),0);assert.deepEqual(errors,[]);await context.close();console.log('No splash: standalone='+standalone+', reducedMotion='+reducedMotion+'; immediate journal entry and saved reload passed');
  }
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
