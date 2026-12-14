import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createStoreServer } from '../server.mjs';

async function withServers(run) {
 const backend=http.createServer(async(req,res)=>{
  const chunks=[];for await(const chunk of req)chunks.push(chunk);
  res.writeHead(202,{'Content-Type':'application/json','Cache-Control':'no-store'});
  res.end(JSON.stringify({method:req.method,path:req.url,authorization:req.headers.authorization,body:Buffer.concat(chunks).toString()}));
 });
 await new Promise(resolve=>backend.listen(0,'127.0.0.1',resolve));
 const server=createStoreServer({apiOrigin:'http://127.0.0.1:'+backend.address().port});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try {await run('http://127.0.0.1:'+server.address().port);}
 finally {for(const item of [server,backend]){item.closeAllConnections();await new Promise(resolve=>item.close(resolve));}}
}

test('store serves frontend assets and both receipt entry paths without exposing server files',()=>withServers(async origin=>{
 for(const path of ['/','/payment/callback?reference=cs_fixture']) {
  const response=await fetch(origin+path);assert.equal(response.status,200);
  const html=await response.text();assert.match(html,/src="\/app.js"/);assert.match(html,/href="\/style.css"/);
 }
 for(const path of ['/app.js','/style.css','/logo.png','/portraits/switch.png'])assert.equal((await fetch(origin+path)).status,200);
 assert.equal((await fetch(origin+'/logo.png')).headers.get('content-type'),'image/png');
 for(const path of ['/portraits/missing.png','/server.mjs','/.env','/config/games.mjs'])assert.equal((await fetch(origin+path)).status,404);
}));

test('API proxy preserves request methods, query, raw body, bearer token and upstream status',()=>withServers(async origin=>{
 const body='{"gameId":"cold-state","quantity":2}';
 const response=await fetch(origin+'/api/checkout?source=store',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer receipt-fixture'},body});
 assert.equal(response.status,202);assert.equal(response.headers.get('cache-control'),'no-store');
 assert.deepEqual(await response.json(),{method:'POST',path:'/api/checkout?source=store',authorization:'Bearer receipt-fixture',body});
 const receipt=await fetch(origin+'/api/orders/cs_fixture',{headers:{Authorization:'Bearer private-receipt'}});
 assert.equal((await receipt.json()).authorization,'Bearer private-receipt');
}));

test('Vercel uses the Commerce backend and keeps callbacks on the storefront',async()=>{
 const config=JSON.parse(await readFile(new URL('../vercel.json',import.meta.url)));
 assert.equal(config.outputDirectory,'public');
 assert.deepEqual(config.rewrites,[{source:'/api/:path*',destination:'https://cold-state-backend.onrender.com/api/:path*'},{source:'/payment/callback',destination:'/'}]);
});
