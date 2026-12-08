// Await each browser result explicitly. Some local browser/Playwright pairs
// resolve waitForFunction(async () => false) with a false handle instead of
// polling; a Promise object must never be treated as a satisfied condition.
async function waitForAsync(page, predicate, argument, {timeout=30000,interval=25}={}) {
  const deadline=Date.now()+timeout;
  do {
    if(await page.evaluate(predicate,argument))return;
    await new Promise(resolve=>setTimeout(resolve,interval));
  } while(Date.now()<deadline);
  throw new Error('Timed out waiting for awaited browser condition: '+predicate.toString());
}
module.exports=waitForAsync;
