import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';

export class AuthError extends Error {
  status: number;
  constructor(message:string,status=400){super(message);this.status=status;}
}
type Account = {id:number;email:string;password_hash:string;role:string;created_at:string};
const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
const email=(value:unknown):string=>{
  if(typeof value!=='string'||value.length>254||!/^\S+@\S+\.\S+$/.test(value.trim()))throw new AuthError('Enter a valid email address');
  return value.trim().toLowerCase();
};
const validPassword=(value:unknown):value is string=>typeof value==='string'&&value.length>=12&&value.length<=128;
export function hashPassword(password:string):string{
  const salt=randomBytes(16).toString('hex');
  return salt+':'+scryptSync(password,salt,64,{N:16384,r:8,p:1}).toString('hex');
}
export function verifyPassword(password:string,encoded:string):boolean{
  const [salt,digest]=encoded.split(':');
  if(!salt||!digest||! /^[0-9a-f]{128}$/.test(digest))return false;
  const actual=scryptSync(password,salt,64,{N:16384,r:8,p:1});
  return timingSafeEqual(actual,Buffer.from(digest,'hex'));
}
export function openAuth(path=':memory:', now=()=>Date.now()){
  const db=new DatabaseSync(path);
  db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS accounts(id INTEGER PRIMARY KEY,email TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'member' CHECK(role IN ('member','admin')),created_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      csrf_hash TEXT NOT NULL,expires_at INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires_at);`);
  const dummy=hashPassword('dummy-password-only-for-timing');
  const publicUser=(a:Account)=>({id:a.id,email:a.email,role:a.role,created_at:a.created_at});
  function register(input:Record<string,unknown>){
    const address=email(input.email);
    if(!validPassword(input.password))throw new AuthError('Password must contain 12–128 characters');
    if(db.prepare('SELECT id FROM accounts WHERE email=?').get(address))throw new AuthError('Account could not be created',409);
    const id=db.prepare('INSERT INTO accounts(email,password_hash) VALUES(?,?)').run(address,hashPassword(input.password)).lastInsertRowid;
    return publicUser(db.prepare('SELECT * FROM accounts WHERE id=?').get(id) as Account);
  }
  function login(input:Record<string,unknown>){
    const address=email(input.email);
    if(typeof input.password!=='string'||input.password.length>128)throw new AuthError('Invalid credentials',401);
    const a=db.prepare('SELECT * FROM accounts WHERE email=?').get(address) as Account|undefined;
    const matches=verifyPassword(input.password,a?.password_hash??dummy);
    if(!a||!matches)throw new AuthError('Invalid credentials',401);
    const token=randomBytes(32).toString('hex'),csrf=randomBytes(32).toString('hex');
    const expires=now()+60*60*1000;
    db.exec('BEGIN IMMEDIATE');
    try{db.prepare('DELETE FROM sessions WHERE expires_at<=?').run(now());
      db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(hash(token),a.id,hash(csrf),expires);db.exec('COMMIT');}
    catch(e){db.exec('ROLLBACK');throw e;}
    return {user:publicUser(a),token,csrf,expires};
  }
  function session(token:string|undefined){
    if(!token||! /^[0-9a-f]{64}$/.test(token))return null;
    const record=db.prepare(`SELECT accounts.*,sessions.csrf_hash,sessions.expires_at FROM sessions
      JOIN accounts ON sessions.account_id=accounts.id WHERE token_hash=? AND expires_at>?`).get(hash(token),now()) as (Account&{csrf_hash:string;expires_at:number})|undefined;
    if(!record)return null;
    return {user:publicUser(record),csrfHash:record.csrf_hash,expires:record.expires_at};
  }
  function authorize(token:string|undefined,csrf?:string,mutation=false){
    const record=session(token);
    if(!record)throw new AuthError('Sign in required',401);
    if(mutation&&(!csrf||! /^[0-9a-f]{64}$/.test(csrf)||!timingSafeEqual(Buffer.from(hash(csrf),'hex'),Buffer.from(record.csrfHash,'hex'))))throw new AuthError('Invalid CSRF token',403);
    return record.user;
  }
  function logout(token:string|undefined,csrf:string|undefined){
    authorize(token,csrf,true);db.prepare('DELETE FROM sessions WHERE token_hash=?').run(hash(token!));
  }
  // All new self-registered users remain members. The admin role is never accepted from input.
  function adminUsers(token:string|undefined){
    const identity=authorize(token);
    if(identity.role!=='admin')throw new AuthError('Administrator access required',403);
    return db.prepare('SELECT id,email,role,created_at FROM accounts ORDER BY id LIMIT 100').all();
  }
  return {register,login,session,authorize,logout,adminUsers,close:()=>db.close()};
}
