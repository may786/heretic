import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openAuth,hashPassword,verifyPassword,AuthError} from '../auth.ts';
import {createApp} from '../server.ts';
const credentials={email:'demo@example.invalid',password:'long-example-password'};
function fixture(t:any){let clock=10;const store=openAuth(':memory:',()=>clock);t.after(()=>store.close());return {store,expire:()=>{clock+=3600001;}};}
test('password salts differ and verification works',()=>{const a=hashPassword(credentials.password),b=hashPassword(credentials.password);assert.notEqual(a,b);assert.equal(verifyPassword(credentials.password,a),true);assert.equal(verifyPassword('incorrect',a),false);});
test('public registration ignores requested admin role and hides password',t=>{const {store}=fixture(t);const user=store.register({...credentials,role:'admin'});assert.equal(user.role,'member');assert.equal('password_hash' in user,false);assert.throws(()=>store.register(credentials),/could not be created/);});
test('session expires; invalid credentials fail',t=>{const {store,expire}=fixture(t);store.register(credentials);assert.throws(()=>store.login({...credentials,password:'incorrect'}),/Invalid credentials/);const login=store.login(credentials);assert.equal(store.session(login.token)?.user.email,credentials.email);expire();assert.equal(store.session(login.token),null);});
test('csrf validation, logout, and role checks',t=>{const {store}=fixture(t);store.register(credentials);const s=store.login(credentials);assert.throws(()=>store.adminUsers(s.token),(e:AuthError)=>e.status===403);assert.throws(()=>store.logout(s.token,'wrong'),(e:AuthError)=>e.status===403);store.logout(s.token,s.csrf);assert.equal(store.session(s.token),null);});
test('HTTP flow exposes no session token in JSON and rejects unauthorized actions',async t=>{
  const {store}=fixture(t);const app=createApp(store);await new Promise<void>(r=>app.listen(0,'127.0.0.1',r));t.after(()=>new Promise<void>(r=>app.close(()=>r())));
  const address=app.address();if(!address||typeof address==='string')throw Error();const base='http://127.0.0.1:'+address.port;
  const post=(path:string,data:unknown,headers:Record<string,string>={})=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(data)});
  assert.equal((await post('/api/register',credentials)).status,201);
  const login=await post('/api/login',credentials);assert.equal(login.status,200);const data=await login.json();assert.equal('token' in data,false);const parts=login.headers.getSetCookie();assert.match(parts[0],/HttpOnly/);assert.match(parts[0],/SameSite=Strict/);
  const cookie=parts.map(c=>c.split(';')[0]).join('; ');const csrf=parts[1].split(';')[0].split('=')[1];
  assert.equal((await fetch(base+'/api/admin/users',{headers:{cookie}})).status,403);
  assert.equal((await post('/api/logout',{}, {cookie})).status,403);
  assert.equal((await post('/api/logout',{}, {cookie,'X-CSRF-Token':csrf})).status,200);
  const me=await fetch(base+'/api/me',{headers:{cookie}});assert.equal((await me.json()).user,null);
});
test('login throttling returns 429',async t=>{const {store}=fixture(t);const app=createApp(store);await new Promise<void>(r=>app.listen(0,'127.0.0.1',r));t.after(()=>new Promise<void>(r=>app.close(()=>r())));const address=app.address();if(!address||typeof address==='string')throw Error();for(let i=0;i<10;i++)await fetch('http://127.0.0.1:'+address.port+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});const r=await fetch('http://127.0.0.1:'+address.port+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});assert.equal(r.status,429);});
