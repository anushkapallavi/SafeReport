const app=document.getElementById('app');
const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids.flat().filter(Boolean));return e};
const P=t=>el('p',{textContent:t}),H=t=>el('h1',{textContent:t}),note=t=>el('p',{className:'note',textContent:t});
const btn=(t,fn)=>el('button',{type:'button',textContent:t,onclick:async e=>{const b=e.currentTarget;b.disabled=true;try{await fn()}catch(x){toast(x.message)}finally{b.disabled=false}}});
const show=(...k)=>{app.replaceChildren(...k.flat().filter(Boolean));scrollTo(0,0)};
let me,token;
async function call(url,body,headers={}){
 const r=await fetch(url,{method:body?'POST':'GET',headers:{...headers,...body&&{'Content-Type':'application/json'}},body:body&&JSON.stringify(body)});
 const j=await r.json();if(!r.ok)throw Error(j.error);return j}
const mine=(url,body)=>call(url,body,{'x-ref':me.ref,'x-key':me.key});
const admin=(url,body)=>call('/api/admin/'+url,body,{'x-token':token});

const CATS={fraud:['💳 Money fraud or online scam','Money taken or a fake offer'],harassment:['💬 Social media harassment','Abuse, threats or bullying'],stalking:['👁 Cyberstalking','Someone keeps watching or contacting you'],identity:['🪪 Identity theft or fake profile','Someone is pretending to be you'],hacking:['🔓 Account hacked','You lost access or see strange activity'],phishing:['🎣 Phishing','Fake messages asking for details'],images:['🛡 Morphed or private images','Images shared or edited without consent'],blackmail:['⚠ Blackmail or extortion','Someone is demanding something'],other:['❓ Something else','Any other online harm']};
const F={what:'What happened? A few lines is enough.',when:'When did it happen?',platform:'Which app or website?',links:'Links or usernames involved',txn:'Transaction ID',amount:'Amount lost',account:'Affected username (never your password)',threat:'What are they demanding or threatening?',ongoing:'Is it still happening?'};
const EXTRA={fraud:['amount','txn','links'],harassment:['links','ongoing'],stalking:['links','ongoing'],identity:['links'],hacking:['account'],phishing:['links'],images:['links'],blackmail:['threat','links','ongoing'],other:['links']};
const input=(name,label,required)=>{const i=name==='what'||name==='links'?el('textarea',{rows:3}):name==='ongoing'?el('select',{},['','Yes','No','Not sure'].map(v=>el('option',{textContent:v}))):el('input',{type:name==='when'?'date':'text'});Object.assign(i,{name,required,maxLength:2000});return el('label',{},label+(required?' (needed)':' (optional)'),i)};
const values=f=>Object.fromEntries(new FormData(f));

const drafts={};
function toast(t){const n=el('div',{className:'toast',textContent:t,role:'alert'});document.body.append(n);setTimeout(()=>n.remove(),4500)}
const steps=n=>el('ol',{className:'steps'},['Type','Details','Evidence'].map((t,i)=>el('li',{textContent:t,className:i+1<n?'done':i+1===n?'now':''})));
const fold=(q,...a)=>el('details',{},el('summary',{textContent:q}),a.map(P));
function card(title,desc,fn){const b=btn('',fn);b.className='choice';const[icon,...words]=title.split(' ');b.append(el('span',{className:'icon',textContent:icon,ariaHidden:'true'}),el('strong',{textContent:words.join(' ')}),el('small',{textContent:desc}));return b}
const start=cat=>{location.hash='file';setTimeout(()=>details(cat))};

function home(){
 const answer=el('div',{ariaLive:'polite'});
 const urgent=[['I’m in danger','Call 112 now. Get to a safe place. You can report here later.'],['Money was just taken','Call 1930 and your bank now. Speed can matter.','fraud'],['Someone is threatening me','Don’t pay. Save the messages. Call 112 if you feel unsafe.','blackmail'],['My private image was shared','Save the links. Don’t forward the image.','images']];
 const chips=urgent.map(([t,a,cat])=>{const b=btn(t,()=>{chips.forEach(c=>c.ariaPressed=String(c===b));answer.replaceChildren(note(a),cat?btn('Report this',()=>start(cat)):'')});b.className='chip';b.ariaPressed='false';return b});
 show(el('section',{className:'hero'},H('Something happened online. We’ll help you report it.'),P('You can start without giving your name.'),btn('File a complaint',()=>location.hash='file')),
  el('h2',{textContent:'Is it urgent?'}),el('div',{},chips),answer,
  el('h2',{textContent:'How it works'}),fold('1. Choose what happened','Pick the closest match.'),fold('2. Describe it','Only a short description is needed.'),fold('3. Add evidence','Optional. Then you get a reference ID and access key.'),
  el('h2',{textContent:'Questions'}),fold('Do I have to give my name?','No. All contact details are optional.'),fold('Is this a police complaint?','No. Use cybercrime.gov.in or a police station to file officially.'),fold('What if I lose my access key?','It cannot be recovered. Save it when you register.'))}

function help(){show(H('Help and privacy'),
 el('h2',{textContent:'Keep this evidence'}),P('Screenshots with dates, links, usernames, messages, emails and payment receipts. Don’t delete chats.'),
 el('h2',{textContent:'Your privacy'}),P('Case details and files are encrypted when stored. The case team can read them. Resolved or closed cases are deleted after 90 days. You can delete yours any time.'),
 el('h2',{textContent:'Is this a police complaint?'}),P('No. To file officially, use cybercrime.gov.in or a police station.'),
 el('h2',{textContent:'Private images'}),P('Adults can use StopNCII.org. If the person was under 18 in the image, use NCMEC Take It Down.'))}

function pick(){
 const grid=el('div',{className:'grid'}),find=el('input',{type:'search',placeholder:'For example: money, password, photo',oninput:()=>draw()});
 const draw=()=>{const w=find.value.toLowerCase().trim(),m=Object.entries(CATS).filter(([k,c])=>(k+' '+c.join(' ')).toLowerCase().includes(w));
  grid.replaceChildren(...(m.length?m:[['other',CATS.other]]).map(([k,[t,d]])=>card(t,d,()=>details(k))))};
 draw();show(steps(1),H('What happened?'),el('label',{},'Search, or choose below',find),grid)}

function details(cat){
 const d=drafts[cat]??={values:{},files:[]};
 const form=el('form',{},['what','when','platform',...EXTRA[cat]].map(n=>input(n,F[n],n==='what')));
 for(const[k,v]of Object.entries(d.values))form.elements[k].value=v;
 const what=form.elements.what,count=el('small'),tally=()=>count.textContent=`${what.value.length} of 2000 characters`;tally();what.after(count);
 form.elements.when.max=new Date().toISOString().slice(0,10);
 form.oninput=()=>{d.values=values(form);tally()};
 form.onsubmit=e=>{e.preventDefault();d.values=values(form);cat==='images'?imageStep(cat,d.values):evidence(cat,d.values)};
 form.append(el('button',{textContent:'Continue'}));
 show(steps(2),H(CATS[cat][0]),note('Nothing is sent yet. Your answers stay here if you go back.'),form,btn('Back',pick))}

function evidence(cat,d){
 const files=drafts[cat].files,list=el('div');
 const draw=()=>list.replaceChildren(...files.map((f,i)=>el('p',{className:'file'},f.type.startsWith('image/')&&el('img',{src:URL.createObjectURL(f),alt:''}),el('span',{textContent:`${f.name} (${Math.ceil(f.size/1000)} KB)`}),btn('Remove',()=>{files.splice(i,1);draw()}))));
 const add=chosen=>{for(const f of chosen){if(!/\.(png|jpe?g|pdf|txt)$/i.test(f.name)||f.size>2e6)toast(f.name+': use PNG, JPG, PDF or TXT up to 2 MB.');else if(files.length>=3)toast('You can add up to 3 files.');else files.push(f)}draw()};
 const picker=el('input',{type:'file',multiple:true,accept:'.png,.jpg,.jpeg,.pdf,.txt',onchange:()=>{add(picker.files);picker.value=''}});
 const zone=el('label',{className:'drop'},'Drop files here or choose them. Up to 3 files, 2 MB each. You can skip this.',picker);
 zone.ondragover=e=>{e.preventDefault();zone.classList.add('over')};zone.ondragleave=()=>zone.classList.remove('over');
 zone.ondrop=e=>{e.preventDefault();zone.classList.remove('over');add(e.dataTransfer.files)};
 draw();show(steps(3),H('Add evidence'),zone,list,
  submit(cat,d,async()=>({files:await Promise.all(files.map(f=>new Promise(ok=>{const r=new FileReader;r.onload=()=>ok({name:f.name,type:f.type||'text/plain',data:r.result.split(',')[1]});r.readAsDataURL(f)})))})),btn('Back',()=>details(cat)))}

async function fingerprint(file){
 const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
 const sha256=hex(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()));
 const bmp=await createImageBitmap(file),cv=el('canvas',{width:9,height:8}),x=cv.getContext('2d');x.drawImage(bmp,0,0,9,8);bmp.close();
 const p=x.getImageData(0,0,9,8).data,g=i=>p[i*4]*.299+p[i*4+1]*.587+p[i*4+2]*.114;
 let bits=0n;for(let r=0;r<8;r++)for(let col=0;col<8;col++)bits=(bits<<1n)|(g(r*9+col)>g(r*9+col+1)?1n:0n);
 return{sha256,dhash:bits.toString(16).padStart(16,'0')}}

function imageStep(cat,d){
 let fp;const out=note('No image chosen. You can continue without one.');
 const f=el('input',{type:'file',accept:'image/*',onchange:async()=>{fp=null;try{fp=await fingerprint(f.files[0]);out.textContent=`Only these codes will be sent. Exact-file code: ${fp.sha256}. Look-alike code: ${fp.dhash}.`}catch{out.textContent='This image could not be read. Try a JPG or PNG.'}f.value=''}});
 show(steps(3),H('Your image stays on your device'),P('Your browser turns it into two codes. The image is never uploaded or saved. The exact-file code misses any edited copy. The look-alike code can miss copies or match the wrong image. Neither removes anything by itself.'),note('Under 18 in the image? Don’t use this step. Use NCMEC Take It Down and contact the police.'),el('label',{},'Choose the image (optional)',f),out,submit(cat,d,async()=>({fingerprint:fp||undefined})),btn('Back',()=>details(cat)))}

function submit(cat,d,extra){
 const ok=el('input',{type:'checkbox'});
 return el('div',{},el('label',{},ok,'I agree to send these details, and any files or image codes shown, to the case team.'),btn('Register incident',async()=>{
  if(!ok.checked)throw Error('Tick the consent box first.');
  me=await call('/api/cases',{category:cat,details:d,consent:true,...await extra()});for(const k in drafts)delete drafts[k];done(cat)}))}

function done(cat){show(H('Your incident is registered'),note(`Reference: ${me.ref}`),note(`Access key: ${me.key}`),btn('Copy both',async()=>{await navigator.clipboard.writeText(`Reference: ${me.ref}\nAccess key: ${me.key}`);toast('Copied. Store it somewhere private.')}),P('Save both now. The key cannot be recovered. This is an automatic acknowledgement, not a police filing. Next, the case team can review it.'),personal(cat),btn('Go to my complaint',dashboard))}

function personal(cat){
 const keys=cat==='images'?['contact']:cat==='hacking'?['contact','account']:cat==='fraud'?['name','contact','txn']:['name','contact'];
 const L={name:'Your name',contact:'Email or phone, so we can reach you',account:F.account,txn:F.txn};
 const form=el('form',{},el('h2',{textContent:'Contact details, all optional'}),P(cat==='images'?'No name or address is needed. You can follow updates here without contact details.':'These help the team follow up.'),keys.map(k=>input(k,L[k])),el('button',{textContent:'Save details'}));
 form.onsubmit=async e=>{e.preventDefault();try{await mine('/api/me/personal',values(form));form.replaceChildren(P('Details saved.'))}catch(x){toast(x.message)}};return form}

async function dashboard(){
 if(!me){const form=el('form',{},input('ref','Reference ID',true),input('key','Access key',true),el('button',{textContent:'Open my complaint'}));
  form.onsubmit=async e=>{e.preventDefault();const v=values(form);me={ref:v.ref.trim(),key:v.key.trim()};try{await dashboard()}catch(x){me=null;toast(x.message);dashboard()}};return show(H('My complaint'),form)}
 const c=await mine('/api/me'),reply=el('textarea',{maxLength:2000,rows:3});
 const next={'Incident Registered':'Keep your evidence. Wait for review.','Under Review':'The team is reading your case.','Additional Information Required':'Please reply below.',Resolved:'No action needed.',Closed:'This case is closed.'}[c.status];
 show(H(c.ref),c.status!=='Closed'&&el('ol',{className:'steps'},['Incident Registered','Under Review','Resolved'].map(t=>el('li',{textContent:t,className:t===c.status?'now':''}))),note(`Status: ${c.status}. ${next}`),c.messages.map(m=>note(`${m.who}: ${m.text}`)),el('label',{},'Send a message or more information',reply),btn('Send message',async()=>{await mine('/api/me/reply',{text:reply.value});dashboard()}),
  c.details.fingerprint&&el('div',{},el('h2',{textContent:'Image removal (demonstration)'}),note(c.removal||'Not requested.'),btn('Try a simulated removal request',async()=>{await mine('/api/me/removal',{});dashboard()})),
  P('Support: cybercrime.gov.in, helpline 1930, emergency 112.'),btn('Sign out',()=>{me=null;location.hash='home'}),btn('Delete my case',async()=>{if(confirm('Delete this case permanently?')){await mine('/api/me/delete',{});me=null;location.hash='home'}}))}

let timer;
async function staff(){
 clearTimeout(timer);
 if(!token){const pw=el('input',{type:'password'});return show(H('Staff sign in'),el('label',{},'Password',pw),btn('Sign in',async()=>{token=(await call('/api/admin/login',{password:pw.value})).token;timer=setTimeout(()=>{token=null;location.hash='home'},9e5);staff()}))}
 const rows=await admin('cases'),list=el('div'),sel=el('select',{},el('option',{value:'',textContent:'All types'}),Object.keys(CATS).map(k=>el('option',{value:k,textContent:CATS[k][0]})));
 (sel.onchange=()=>list.replaceChildren(...rows.filter(r=>!sel.value||r.category===sel.value).map(r=>btn(`${r.ref}, ${r.category}, ${r.status}`,()=>review(r.ref)))))();
 show(H('Incoming complaints'),sel,list,btn('View audit log',async()=>show(H('Audit log'),(await admin('audit')).map(a=>P(`${new Date(a.at).toLocaleString()} ${a.action} ${a.ref}`)),btn('Back',staff))))}
async function review(ref){
 const c=await admin('cases/'+ref),msg=el('textarea',{maxLength:2000}),st=el('select',{},['Incident Registered','Under Review','Additional Information Required','Resolved','Closed'].map(s=>el('option',{textContent:s,selected:s===c.status})));
 show(H(ref),Object.entries({...c.details,...c.personal}).map(([k,v])=>note(`${k}: ${typeof v==='object'?JSON.stringify(v):v}`)),c.removal&&note(c.removal),c.messages.map(m=>note(`${m.who}: ${m.text}`)),
  c.files.map(f=>btn('Download '+f.name,async()=>{const d=await admin('files/'+f.id);el('a',{href:`data:application/octet-stream;base64,${d.data}`,download:d.name}).click()})),
  el('label',{},'Status',st),el('label',{},'Message or request to the victim',msg),btn('Save update',async()=>{await admin('cases/'+ref,{status:st.value,message:msg.value});review(ref)}),btn('Back',staff))}

const routes={file:pick,track:dashboard,help,staff};
const go=()=>Promise.resolve((routes[location.hash.slice(1)]||home)()).catch(e=>toast(e.message));
onhashchange=go;go();
