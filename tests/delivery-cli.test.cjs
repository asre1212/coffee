const {test}=require('node:test'),assert=require('node:assert/strict');
const {webcrypto,randomUUID}=require('node:crypto'),{spawnSync}=require('node:child_process');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
globalThis.crypto ||= webcrypto;
const core=require('../assistant-inbox-core.js')('coffee');
test('external delivery CLI encrypts a synthetic valid batch and never overwrites its output',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'coffee-cli-fixture-'));
 try{
  const pair=await crypto.subtle.generateKey({name:'RSA-OAEP',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},false,['encrypt','decrypt']),publicKey=await crypto.subtle.exportKey('jwk',pair.publicKey),keyId=await core.keyId(publicKey);
  const recipient={type:'coffee-assistant-public-key',version:1,publicKey,keyId},payload={app:'coffee',version:1,id:randomUUID(),entries:[{id:randomUUID(),name:'Synthetic CLI bean',method:'espresso'}]};
  const keyPath=path.join(dir,'public-key.json'),inputPath=path.join(dir,'synthetic-input.json'),outputPath=path.join(dir,payload.id+'.json');await fs.writeFile(keyPath,JSON.stringify(recipient),{mode:0o600});await fs.writeFile(inputPath,JSON.stringify(payload),{mode:0o600});
  const args=[path.join(__dirname,'../scripts/create-delivery.mjs'),keyPath,inputPath,outputPath],result=spawnSync(process.execPath,args,{encoding:'utf8'});assert.equal(result.status,0,result.stderr);const text=await fs.readFile(outputPath,'utf8');assert.equal(text.includes('Synthetic CLI bean'),false);const decoded=await core.decryptDelivery(JSON.parse(text),{privateKey:pair.privateKey,keyId});assert.equal(decoded.entries[0].name,payload.entries[0].name);assert.equal(decoded.entries[0].rating,null);
  assert.equal(spawnSync(process.execPath,args,{encoding:'utf8'}).status,1);assert.equal(await fs.readFile(outputPath,'utf8'),text);
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
