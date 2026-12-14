import http from 'node:http';
import https from 'node:https';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const files={'/':'index.html','/app.js':'app.js','/style.css':'style.css','/logo.png':'logo.png','/payment/callback':'index.html'};
export function createStoreServer({apiOrigin=process.env.COMMERCE_API_ORIGIN||'https://cold-state-backend.onrender.com'}={}) {
 const upstream=new URL(apiOrigin);
 if(!['http:','https:'].includes(upstream.protocol))throw Error('Invalid commerce API origin');
 return http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname.startsWith('/api/')) {
   const headers={...req.headers,host:upstream.host};delete headers.connection;
   const request=(upstream.protocol==='https:'?https:http).request(new URL(url.pathname+url.search,upstream),{method:req.method,headers},response=>{
    res.writeHead(response.statusCode,response.headers);response.pipe(res);
   });
   request.setTimeout(15000,()=>request.destroy(Error('Commerce API timeout')));
   request.on('error',()=>{
    if(res.headersSent)return res.destroy();
    res.writeHead(502,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify({error:'service_unavailable'}));
   });
   req.on('aborted',()=>request.destroy());req.pipe(request);return;
  }
  const file=files[url.pathname]||(/^\/portraits\/[a-z0-9_]+\.png$/.test(url.pathname)?url.pathname.slice(1):null);
  if(!file||!['GET','HEAD'].includes(req.method)){res.writeHead(404);return res.end('Not found');}
  try {
   const data=await readFile(new URL('./public/'+file,import.meta.url));
   res.writeHead(200,{'Content-Type':file.endsWith('.png')?'image/png':file.endsWith('.js')?'text/javascript; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':'text/html; charset=utf-8','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
   res.end(req.method==='HEAD'?undefined:data);
  }catch(error){res.writeHead(error.code==='ENOENT'?404:500);res.end(error.code==='ENOENT'?'Not found':'Server error');}
 });
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
 createStoreServer().listen(process.env.PORT||3000,()=>console.log('Store running'));
}
