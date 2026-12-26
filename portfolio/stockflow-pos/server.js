import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { DomainError, openInventory } from './inventory.js';
const assets = new Map([['/',['index.html','text/html']],['/app.js',['app.js','text/javascript']],['/styles.css',['styles.css','text/css']]]);
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));};
async function body(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) throw new DomainError('JSON content type required',415);
  let raw=''; for await(const chunk of req){raw+=chunk; if(Buffer.byteLength(raw)>65536) throw new DomainError('Request too large',413);}
  try { const data=JSON.parse(raw); if (!data || typeof data!=='object' || Array.isArray(data)) throw Error(); return data; }
  catch { throw new DomainError('Invalid JSON body'); }
}
export function createApp(inventory) {
  return createServer(async(req,res)=>{
    try {
      const path=new URL(req.url,'http://localhost').pathname;
      if(req.method==='GET' && assets.has(path)) {
        const [file,type]=assets.get(path); res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Content-Security-Policy':"default-src 'self'; style-src 'self'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff'});
        return res.end(await readFile(new URL('./public/'+file,import.meta.url)));
      }
      if(req.method==='GET'){
        const handlers={'/api/products':inventory.list,'/api/summary':inventory.summary,'/api/sales':inventory.sales};
        if(Object.hasOwn(handlers,path)) return json(res,200,handlers[path]());
      }
      if(req.method==='POST'){
        // Require JSON; cross-origin browser forms cannot silently mutate data.
        if(path==='/api/products') return json(res,201,inventory.addProduct(await body(req)));
        if(path==='/api/sales') return json(res,201,inventory.checkout((await body(req)).items));
        const match=path.match(/^\/api\/products\/(\d+)\/restock$/);
        if(match) return json(res,200,inventory.restock(Number(match[1]),(await body(req)).quantity));
      }
      return json(res,404,{error:'Route not found'});
    } catch(e) { if(!(e instanceof DomainError)) console.error(e); return json(res,e.status??500,{error:e instanceof DomainError?e.message:'Internal server error'}); }
  });
}
if(process.argv[1] && fileURLToPath(import.meta.url)===process.argv[1]){
  const inventory=openInventory(process.env.DB_PATH??'stockflow.db');
  if(!inventory.list().length) for(const [sku,name,price,stock] of [['KB-01','Mechanical keyboard',15900,14],['MS-02','Wireless mouse',7900,3],['HD-03','USB-C hub',12900,12]]) inventory.addProduct({sku,name,price_cents:price,stock,reorder_level:5});
  const port=Number(process.env.PORT??3000); createApp(inventory).listen(port,'127.0.0.1',()=>console.log('StockFlow: http://127.0.0.1:'+port));
}
