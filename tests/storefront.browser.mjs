import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { createStoreServer } from '../server.mjs';
const catalogue=JSON.parse(await readFile(new URL('./fixtures/catalogue.json',import.meta.url),'utf8'));
let enabled=false,stale=false,delivered=false,submitted,receiptToken;const reference='cs_'+'a'.repeat(40);
const commerce={products:async()=>catalogue.map(p=>({...p,catalogueReady:!stale,enabled:!stale&&!p.includedInBuild&&enabled&&['credits-100','bundle:scout_kit','bundle:covert_pack','bundle:operator_pack','takedown:silent_approach','takedown:close_quarters','takedown:blade_work'].includes(p.id)})),recipient:async()=>({publicId:'shadow_7'}),
 checkout:async input=>{submitted=input;receiptToken=input.receiptToken;return {reference};},
 receipt:async(ref,token)=>{assert.equal(ref,reference);assert.equal(token,receiptToken);return {delivery_state:delivered?'delivered':'pending',initialization_state:'ready',authorization_url:'https://checkout.paystack.com/fixture'};}};
const backend=http.createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;let value;
 if(req.method==='GET'&&path==='/api/games')value=[{id:'cold-state',name:'Cold State',description:'Gear up.'}];
 else if(req.method==='GET'&&path==='/api/products/cold-state')value=await commerce.products();
 else if(req.method==='POST'&&path==='/api/player/validate')value={playerId:(await commerce.recipient()).publicId};
 else if(req.method==='POST'&&path==='/api/checkout'){
  const chunks=[];for await(const chunk of req)chunks.push(chunk);
  value=await commerce.checkout(JSON.parse(Buffer.concat(chunks)));
 }else if(req.method==='GET'&&path.startsWith('/api/orders/'))value=await commerce.receipt(path.slice('/api/orders/'.length),req.headers.authorization?.replace(/^Bearer /,''));
 else {res.writeHead(404);return res.end();}
 res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(value));
});
await new Promise(resolve=>backend.listen(0,'127.0.0.1',resolve));
const server=createStoreServer({apiOrigin:'http://127.0.0.1:'+backend.address().port});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1000}});const page=await context.newPage();
const consoleErrors=[];page.on('pageerror',error=>consoleErrors.push(error.message));
await page.route('https://checkout.paystack.com/**',route=>route.fulfill({status:200,contentType:'text/html',body:'<h1>Offline payment fixture</h1>'}));
try {
 await page.goto(origin);await page.locator('.product').last().waitFor();assert.equal(await page.locator('.product').count(),29);
 assert.equal(await page.locator('button[data-buy]:enabled').count(),0);
 await page.getByText('PAYSTACK TEST MODE',{exact:true}).waitFor();
 assert.equal(await page.locator('button[data-game-item]').count(),5);
 assert.equal(await page.locator('[data-sku="character:ahmed"] .price').textContent(),'FREE · INCLUDED');
 assert.equal(await page.locator('[data-sku="bundle:covert_pack"] .price').textContent(),'₦2,000');
 assert.equal(await page.locator('[data-sku="bundle:operator_pack"] .price').textContent(),'₦2,500');
 assert.equal(await page.locator('[data-sku="credits-100"] .price').textContent(),'₦100');
 assert.equal(await page.locator('[data-sku="bundle:scout_kit"] .price').textContent(),'₦1,500');
 for(const [name,pack] of [['scout_kit','SILENT APPROACH'],['covert_pack','CLOSE QUARTERS'],['operator_pack','BLADE WORK']])
  assert.ok((await page.locator(`[data-sku="bundle:${name}"] .desc`).textContent()).includes(pack));
 assert.equal(await page.locator('[data-sku="bundle:covert_pack"] img').count(),2);
 const portrait=await page.request.get(origin+'/portraits/switch.png');assert.equal(portrait.status(),200);
 assert.equal((await page.request.get(origin+'/portraits/not-a-portrait.png')).status(),404);
 await page.locator('[data-game-item="takedown:silent_approach"]').click();await page.locator('#modal').getByText(/3,000 coins/).waitFor();await page.locator('.close').click();
 await page.locator('[data-game-item="character:lowtide"]').click();await page.locator('#modal').getByText(/400 coins/).waitFor();await page.locator('.close').click();
 await page.screenshot({path:'/private/tmp/sleepy-store-split/desktop.png',fullPage:true});
 await page.getByRole('button',{name:'TAKEDOWNS',exact:true}).click();assert.equal(await page.locator('.product').count(),3);
 for(const [sku,price] of [['takedown:silent_approach','₦1,500'],['takedown:close_quarters','₦2,000'],['takedown:blade_work','₦2,500']])assert.equal(await page.locator(`[data-sku="${sku}"] .price`).textContent(),price);
 await page.getByRole('button',{name:'WEAPONS',exact:true}).click();assert.equal(await page.locator('.product').count(),9);
 await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'ALL ITEMS',exact:true}).click();
 assert.equal(await page.locator('.product').count(),29);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.screenshot({path:'/private/tmp/sleepy-store-split/mobile.png',fullPage:true});
 await page.goto(origin+'/?sku=takedown%3Ablade_work');
 await page.locator('[data-sku="takedown:blade_work"].linked-product').waitFor();assert.equal(await page.locator('#modal').isVisible(),false);
 enabled=true;stale=true;
 await page.goto(origin+'/?sku=takedown%3Ablade_work');await page.getByText('Prices are being updated. Please check back shortly.',{exact:true}).waitFor();
 assert.equal(await page.locator('#modal').isVisible(),false);assert.equal(await page.locator('button[data-buy]:enabled').count(),0);
 stale=false;
 for(const sku of ['takedown:silent_approach','takedown:close_quarters','takedown:blade_work','bundle:scout_kit','bundle:covert_pack','bundle:operator_pack']) {
  await page.goto(origin+'/?sku='+encodeURIComponent(sku));await page.locator('#pid').waitFor();
  assert.equal(await page.locator('#qty').count(),0);assert.equal(submitted,undefined);
  assert.ok((await page.locator('.summary').textContent()).includes(catalogue.find(p=>p.id===sku).name));
 }
 await page.goto(origin+'/?sku='+encodeURIComponent('<script>alert(1)</script>'));
 await page.locator('.product').last().waitFor();assert.equal(await page.locator('#modal').isVisible(),false);
 await page.goto(origin);await page.locator('button[data-buy="credits-100"]:enabled').waitFor();
 await page.locator('button[data-buy="credits-100"]').click();await page.locator('#pid').fill('Shadow_7');await page.locator('#email').fill('receipt@example.invalid');await page.locator('#qty').fill('2');
 await page.getByRole('button',{name:'REVIEW PURCHASE',exact:true}).click();await page.locator('#recipient').waitFor();assert.equal(await page.locator('#recipient').textContent(),'shadow_7');
 await page.getByRole('button',{name:'CONTINUE TO PAYSTACK',exact:true}).click();await page.waitForURL('https://checkout.paystack.com/fixture');
 assert.equal(submitted.quantity,2);assert.equal(submitted.playerId,'shadow_7');assert.equal(submitted.amount,undefined);assert.equal(submitted.price,undefined);assert.match(receiptToken,/^[a-zA-Z0-9_-]{43}$/);
 delivered=true;await page.goto(origin+'/payment/callback?reference='+reference);await page.getByRole('heading',{name:'Purchase delivered',exact:true}).waitFor();
 await page.locator('.close').click();await page.locator('button[data-buy="bundle:covert_pack"]').click();
 await page.locator('#pid').waitFor();assert.equal(await page.locator('#qty').count(),0);
 for(const sku of ['takedown:silent_approach','takedown:close_quarters','takedown:blade_work'])assert.equal(await page.locator(`[data-sku="${sku}"] button.buy`).isDisabled(),false);
 await page.goto(origin+'/?reference='+reference);await page.getByRole('heading',{name:'Purchase delivered',exact:true}).waitFor();
 const missingReceipt=await context.newPage();await missingReceipt.goto(origin+'/?reference=cs_'+'b'.repeat(40));await missingReceipt.getByRole('heading',{name:'Purchase support',exact:true}).waitFor();await missingReceipt.close();
 await page.getByRole('button',{name:'Close',exact:true}).click();await page.getByRole('button',{name:'ALL GAMES',exact:true}).click();await page.getByRole('heading',{name:'OUR GAMES',exact:true}).waitFor();
 assert.equal(await page.locator('header img').evaluate(img=>img.complete&&img.naturalWidth>0),true);
 assert.equal(consoleErrors.length,0);console.log('PASS: Desktop/mobile layout, 29 real game products, portraits, coin/free/test prices, guest recipient review, quantity, token-protected receipt, verified delivery and permanent bundle checkout; no external payment requests.');
} finally {await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));backend.closeAllConnections();await new Promise(resolve=>backend.close(resolve));}
