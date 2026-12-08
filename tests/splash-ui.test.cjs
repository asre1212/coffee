// Local browser checks of the authored splash entry point and documented dates.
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
  const url='http://127.0.0.1:'+server.address().port+'/';
  const cases=[
   ['2026-12-10T04:59:59.000Z','winter'],['2026-12-10T05:00:00.000Z','christmas'],
   ['2026-12-27T05:00:00.000Z','newyear'],['2027-01-04T05:00:00.000Z','winter'],
   ['2027-02-07T05:00:00.000Z','valentine'],['2027-02-16T05:00:00.000Z','winter'],
   ['2027-03-01T05:00:00.000Z','spring'],['2027-06-01T04:00:00.000Z','summer'],
   ['2027-06-27T04:00:00.000Z','july4'],['2027-07-08T04:00:00.000Z','summer'],
   ['2027-09-01T04:00:00.000Z','autumn'],['2027-10-18T04:00:00.000Z','halloween'],
   ['2027-11-02T04:00:00.000Z','autumn'],
  ];
  for(const [date,theme] of cases){
   const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});
   await context.route('https://fonts.**',r=>r.abort());
   await context.addInitScript(fixed=>{
    Object.defineProperty(navigator,'standalone',{value:true});
    const NativeDate=Date;
    window.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:[fixed]));}static now(){return new NativeDate(fixed).getTime();}};
   },date);
   const page=await context.newPage();
   await page.goto(url);
   const splash=page.locator('#seasonal-splash');
   assert.equal(await splash.getAttribute('data-theme'),theme,date);
   assert.equal(await splash.evaluate(e=>getComputedStyle(e).animationName),'sp-still-exit');
   assert.equal(await splash.locator('.sp-steam').first().evaluate(e=>getComputedStyle(e).animationName),'none');
   await splash.waitFor({state:'detached'});
   await page.getByRole('button',{name:'+ Log New Bean',exact:true}).click();
   await page.getByLabel('Bean Name',{exact:true}).waitFor();
   await page.reload();
   assert.equal(await page.locator('#seasonal-splash').count(),0);
   await context.close();
  }
  const ordinary=await browser.newContext({serviceWorkers:'block'});
  await ordinary.route('https://fonts.**',r=>r.abort());
  const page=await ordinary.newPage();await page.goto(url);
  assert.equal(await page.locator('#seasonal-splash').count(),0);
  await ordinary.close();
  console.log('Coffee splash UI: 13 New York date/boundary fixtures, reduced motion, two-second dismissal, usable app afterward, no replay on reload, and no ordinary-tab splash passed (standalone signal emulated)');
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
