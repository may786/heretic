import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { AuthError, openAuth } from './auth.ts';

type Store=ReturnType<typeof openAuth>;
const files:Record<string,[string,string]>={'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/style.css':['style.css','text/css']};
function json(res:ServerResponse,status:number,data:unknown){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));}
function cookies(req:IncomingMessage){const entries=(req.headers.cookie??'').split(';').map(x=>x.trim().split('='));return Object.fromEntries(entries.filter(x=>x.length===2));}
async function body(req:IncomingMessage):Promise<Record<string,unknown>>{
  if(req.headers['content-type']?.split(';')[0]!=='application/json')throw new AuthError('JSON required',415);
  let data='';for await(const chunk of req){data+=chunk;if(Buffer.byteLength(data)>8192)throw new AuthError('Payload too large',413);}
  try{const result=JSON.parse(data);if(!result||typeof result!=='object'||Array.isArray(result))throw Error();return result;}
  catch{throw new AuthError('Invalid JSON');}
}
export function createApp(store:Store,options:{secure?:boolean;now?:()=>number}={}){
  const secure=options.secure??false,now=options.now??Date.now;
  const attempts=new Map<string,{count:number;until:number}>();
  const cookie=(name:string,value:string,maxAge:number,httpOnly=true)=>name+'='+value+'; Path=/; SameSite=Strict; Max-Age='+maxAge+(httpOnly?'; HttpOnly':'')+(secure?'; Secure':'');
  function limit(key:string){
    const time=now();for(const [k,v] of attempts)if(v.until<=time)attempts.delete(k);
    const current=attempts.get(key)??{count:0,until:time+60000};
    if(current.count>=10)throw new AuthError('Too many requests; try again in a minute',429);
    current.count++;attempts.set(key,current);
  }
  return createServer(async(req,res)=>{
    try{
      const path=new URL(req.url??'/','http://localhost').pathname;
      if(req.method==='GET'&&Object.hasOwn(files,path)){
        const [file,type]=files[path];const data=await readFile(new URL('./public/'+file,import.meta.url));
        res.writeHead(200,{'Content-Type':type+'; charset=utf-8','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"});
        return res.end(data);
      }
      const c=cookies(req), token=c.session;
      if(req.method==='GET'&&path==='/api/me')return json(res,200,{user:store.session(token)?.user??null});
      if(req.method==='GET'&&path==='/api/admin/users')return json(res,200,store.adminUsers(token));
      if(req.method==='POST'&&(path==='/api/register'||path==='/api/login')){
        limit((req.socket.remoteAddress??'local')+':'+path);
        const data=await body(req);
        if(path==='/api/register')return json(res,201,store.register(data));
        const previous=store.session(token);
        if(previous){
          const supplied=req.headers['x-csrf-token'];store.logout(token,typeof supplied==='string'?supplied:undefined);
        }
        const result=store.login(data);
        res.setHeader('Set-Cookie',[cookie('session',result.token,3600),cookie('csrf',result.csrf,3600,false)]);
        return json(res,200,{user:result.user});
      }
      if(req.method==='POST'&&path==='/api/logout'){
        await body(req);const csrf=req.headers['x-csrf-token'];
        store.logout(token,typeof csrf==='string'?csrf:undefined);
        res.setHeader('Set-Cookie',[cookie('session','',0),cookie('csrf','',0,false)]);
        return json(res,200,{ok:true});
      }
      return json(res,404,{error:'Route not found'});
    }catch(e){if(!(e instanceof AuthError))console.error(e);return json(res,e instanceof AuthError?e.status:500,{error:e instanceof AuthError?e.message:'Internal server error'});}
  });
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
  const store=openAuth(process.env.DB_PATH??'auth.db');const port=Number(process.env.PORT??3002);
  createApp(store).listen(port,'127.0.0.1',()=>console.log('Secure Auth Lab: http://127.0.0.1:'+port));
}
