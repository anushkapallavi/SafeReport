const http=require('http'),https=require('https'),fs=require('fs'),path=require('path'),c=require('crypto');
const {DatabaseSync}=require('node:sqlite');
const KEY=Buffer.from(process.env.DATA_KEY||'','hex'), PW=process.env.ADMIN_PASSWORD||'';
if(KEY.length!==32||PW.length<12){console.error('Set DATA_KEY (64 hex chars) and ADMIN_PASSWORD (12+ chars)');process.exit(1)}
const db=new DatabaseSync(process.env.DB_PATH||'data.db');
db.exec(`PRAGMA foreign_keys=ON;PRAGMA secure_delete=ON;
CREATE TABLE IF NOT EXISTS cases(ref TEXT PRIMARY KEY,key_hash TEXT,category TEXT,status TEXT,data BLOB,personal BLOB,removal TEXT,updated INTEGER);
CREATE TABLE IF NOT EXISTS files(id TEXT PRIMARY KEY,ref TEXT REFERENCES cases ON DELETE CASCADE,name BLOB,type TEXT,body BLOB);
CREATE TABLE IF NOT EXISTS messages(ref TEXT REFERENCES cases ON DELETE CASCADE,who TEXT,body BLOB,at INTEGER);
CREATE TABLE IF NOT EXISTS audit(at INTEGER,action TEXT,ref TEXT);`);
const q=(s,...a)=>db.prepare(s).all(...a), run=(s,...a)=>db.prepare(s).run(...a);
const enc=v=>{const iv=c.randomBytes(12),x=c.createCipheriv('aes-256-gcm',KEY,iv),d=Buffer.concat([x.update(v),x.final()]);return Buffer.concat([iv,x.getAuthTag(),d])};
const dec=b=>{b=Buffer.from(b);const x=c.createDecipheriv('aes-256-gcm',KEY,b.subarray(0,12));x.setAuthTag(b.subarray(12,28));return Buffer.concat([x.update(b.subarray(28)),x.final()])};
const json=b=>b?JSON.parse(dec(b)):null, sha=s=>c.createHash('sha256').update(s).digest('hex');
const log=(a,ref='')=>run('INSERT INTO audit VALUES(?,?,?)',Date.now(),a,ref);
const CATS=['fraud','harassment','stalking','identity','hacking','phishing','images','blackmail','other'];
const STATUS=['Incident Registered','Under Review','Additional Information Required','Resolved','Closed'];
const sessions=new Map(),hits=new Map();
function limit(k,max){const n=Date.now(),a=(hits.get(k)||[]).filter(t=>n-t<600000);if(a.length>=max)fail(429,'Too many tries. Wait 10 minutes.');a.push(n);hits.set(k,a)}
function fail(code,msg){throw Object.assign(new Error(msg),{code})}
const text=(v,max=2000)=>{if(typeof v!=='string'||v.length>max)fail(400,'A field is missing or too long.');return v.trim()};
const fields=(o,keys)=>Object.fromEntries(keys.filter(k=>o?.[k]).map(k=>[k,text(o[k])]));
const MAGIC={'image/png':'89504e47','image/jpeg':'ffd8ff','application/pdf':'25504446','text/plain':''};
// Retention: delete resolved or closed cases after 90 days
const purge=()=>run("DELETE FROM cases WHERE status IN('Resolved','Closed') AND updated<?",Date.now()-90*864e5);
purge();setInterval(purge,864e5);
const view=r=>({ref:r.ref,category:r.category,status:r.status,removal:r.removal,details:json(r.data),personal:json(r.personal),
 files:q('SELECT id,name,type FROM files WHERE ref=?',r.ref).map(f=>({id:f.id,type:f.type,name:dec(f.name).toString()})),
 messages:q('SELECT who,body,at FROM messages WHERE ref=?',r.ref).map(m=>({who:m.who,at:m.at,text:dec(m.body).toString()}))});

function api(req,p,b,ip){
 if(req.method==='POST'&&p==='/api/cases'){
  limit('new'+ip,10);
  if(!CATS.includes(b.category)||b.consent!==true)fail(400,'Choose a type and give consent.');
  const d=fields(b.details,['what','when','platform','links','txn','amount','account','threat','ongoing']);
  if(!d.what)fail(400,'Tell us what happened.');
  if(b.category==='images'&&b.files?.length)fail(400,'Images are not accepted for this type.');
  if(b.fingerprint){const{sha256,dhash}=b.fingerprint;if(!/^[0-9a-f]{64}$/.test(sha256)||!/^[0-9a-f]{16}$/.test(dhash))fail(400,'Bad fingerprint.');d.fingerprint={sha256,dhash}}
  const files=(b.files||[]).slice(0,3).map(f=>{const body=Buffer.from(String(f.data),'base64');
   if(!(f.type in MAGIC)||body.length>2e6||!body.toString('hex',0,4).startsWith(MAGIC[f.type]))fail(400,'Use PNG, JPG, PDF or TXT, up to 2 MB each.');
   return[c.randomUUID(),enc(text(f.name,200)),f.type,enc(body)]});
  const ref='CR-'+c.randomBytes(5).toString('hex').toUpperCase(),key=c.randomBytes(16).toString('hex');
  run('INSERT INTO cases VALUES(?,?,?,?,?,NULL,NULL,?)',ref,sha(key),b.category,STATUS[0],enc(JSON.stringify(d)),Date.now());
  for(const[id,n,t,body]of files)run('INSERT INTO files VALUES(?,?,?,?,?)',id,ref,n,t,body);
  return{ref,key};
 }
 if(p.startsWith('/api/me')){
  limit('me'+ip,60);
  const r=q('SELECT * FROM cases WHERE ref=?',String(req.headers['x-ref']))[0];
  if(!r||r.key_hash!==sha(String(req.headers['x-key'])))fail(401,'Reference or access key is wrong.');
  if(req.method==='GET')return view(r);
  if(p==='/api/me/personal')run('UPDATE cases SET personal=? WHERE ref=?',enc(JSON.stringify(fields(b,['name','contact','account','txn']))),r.ref);
  else if(p==='/api/me/reply')run('INSERT INTO messages VALUES(?,?,?,?)',r.ref,'You',enc(text(b.text)),Date.now());
  else if(p==='/api/me/removal'){if(!json(r.data).fingerprint)fail(400,'No fingerprint on this case.');
   run('UPDATE cases SET removal=? WHERE ref=?','SIMULATION: request saved here only. Nothing was sent to any platform. No image has been removed.',r.ref)}
  else if(p==='/api/me/delete')run('DELETE FROM cases WHERE ref=?',r.ref);
  else fail(404,'Not found.');
  return{ok:true};
 }
 if(p==='/api/admin/login'){
  limit('login'+ip,5);limit('login-all',30);
  if(!c.timingSafeEqual(Buffer.from(sha(String(b.password))),Buffer.from(sha(PW)))){log('login failed');fail(401,'Wrong password.')}
  const t=c.randomBytes(24).toString('hex');sessions.set(t,Date.now()+9e5);log('login');return{token:t};
 }
 if(p.startsWith('/api/admin/')){
  if(!(sessions.get(req.headers['x-token'])>Date.now()))fail(401,'Session expired. Sign in again.');
  const[,,,what,id]=p.split('/');
  if(what==='audit')return q('SELECT * FROM audit ORDER BY at DESC LIMIT 100');
  if(what==='cases'&&!id)return q('SELECT ref,category,status FROM cases ORDER BY updated DESC');
  if(what==='files'){const f=q('SELECT * FROM files WHERE id=?',id)[0]||fail(404,'Not found.');log('open file',f.ref);return{name:dec(f.name).toString(),type:f.type,data:dec(f.body).toString('base64')}}
  const r=q('SELECT * FROM cases WHERE ref=?',id)[0]||fail(404,'Not found.');
  if(req.method==='GET'){log('view',id);return view(r)}
  if(!STATUS.includes(b.status))fail(400,'Unknown status.');
  run('UPDATE cases SET status=?,updated=? WHERE ref=?',b.status,Date.now(),id);
  if(b.message)run('INSERT INTO messages VALUES(?,?,?,?)',id,'Case team',enc(text(b.message)),Date.now());
  log('set '+b.status,id);return{ok:true};
 }
 fail(404,'Not found.');
}

const STATIC={'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/style.css':['style.css','text/css']};
function handle(req,res){
 const p=req.url.split('?')[0];
 res.setHeader('Content-Security-Policy',"default-src 'self';img-src 'self' blob: data:;object-src 'none';frame-ancestors 'none';form-action 'self'");
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Cache-Control','no-store');
 if(STATIC[p]){res.setHeader('Content-Type',STATIC[p][1]+';charset=utf-8');return res.end(fs.readFileSync(path.join(__dirname,'public',STATIC[p][0])))}
 let chunks=[],size=0;
 req.on('data',x=>{size+=x.length;if(size>9e6)req.destroy();else chunks.push(x)});
 req.on('end',()=>{let code=200,out;
  try{if(req.method==='POST'&&req.headers['content-type']!=='application/json')fail(415,'Send JSON.');
   out=api(req,p,chunks.length?JSON.parse(Buffer.concat(chunks)):{},(process.env.TRUST_PROXY&&req.headers['x-forwarded-for']?.split(',')[0].trim())||req.socket.remoteAddress)}
  catch(e){code=e.code>=400?e.code:400;out={error:e.code>=400?e.message:'Request could not be processed.'}}
  res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(out))});
}
const {TLS_KEY,TLS_CERT,PORT=3000}=process.env;
(TLS_KEY?https.createServer({key:fs.readFileSync(TLS_KEY),cert:fs.readFileSync(TLS_CERT)},handle):http.createServer(handle))
 .listen(PORT,()=>console.log('Running on port '+PORT));
