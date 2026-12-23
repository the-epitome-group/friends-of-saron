'use strict';
const byId=id=>document.getElementById(id);
const message=byId('body'), mic=byId('mic'), voice=byId('voice'), audio=byId('welcome'), hear=byId('hear'), lookup=byId('lookup');
const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
let recognition=null;

function plot(){
 const m=message.value.match(/\b([A-K])(?:\s*(?:-|dash)\s*|\s+)?(\d{1,2})\b/i);
 return m?m[1].toUpperCase()+'-'+m[2].padStart(2,'0'):'';
}
function update(){
 const k=plot();lookup.hidden=!k;
 lookup.textContent=k?'View '+k+' on the map ↗':'';
 lookup.href='/#burials/'+k;

 byId('status').textContent='Owain’s replies will appear in My requests.';
}
message.addEventListener('input',update);
hear.onclick=async()=>{
 if(!audio.paused){audio.pause();return}
 if(recognition)recognition.stop();
 try{audio.currentTime=0;await audio.play()}catch{voice.textContent='Unable to play the greeting. You can still type your request.'}
};
audio.onplaying=()=>hear.querySelector('span').textContent='Pause';
audio.onpause=audio.onended=()=>hear.querySelector('span').textContent='Listen';
function idle(){
 recognition=null;mic.setAttribute('aria-pressed','false');mic.querySelector('span').textContent=Speech?'Speak to Owain':'Type or dictate a message';
 message.readOnly=false;byId('send').disabled=false;
}
if(!Speech){idle();voice.textContent='Tap the microphone on your keyboard to dictate, or type below.'}
mic.onclick=()=>{
 audio.pause();
 if(!Speech){message.focus();return}
 if(recognition){recognition.stop();return}
 const r=recognition=new Speech();
 const before=message.value.trim();let last='',failed=false;
 r.lang='en-GB';r.continuous=false;r.interimResults=true;
 mic.setAttribute('aria-pressed','true');mic.querySelector('span').textContent='Finish speaking';
 message.readOnly=true;byId('send').disabled=true;
 voice.textContent='Listening… Your browser handles dictation.';
 r.onresult=e=>{
   last=Array.from(e.results,x=>x[0].transcript).join(' ').trim();
   message.value=[before,last].filter(Boolean).join(' ');update();
 };
 r.onerror=e=>{failed=true;voice.textContent=e.error==='not-allowed'?'Allow microphone access or type your request below.':'Dictation was unavailable. Use your keyboard microphone or type below.'};
 r.onend=()=>{idle();if(!failed)voice.textContent=last?'Check the wording and any plot numbers before continuing.':'No words heard. Try again or type below.'};
 try{r.start()}catch{idle();voice.textContent='Please use your keyboard microphone or type below.'}
};
document.addEventListener('visibilitychange',()=>{if(document.hidden){recognition?.stop();audio.pause()}});
const dialog=byId('verify'), files=byId('files'), statusText=byId('status');
const apiBase='https://rixllmbogporsctwdiif.supabase.co/functions/v1/saron-support?op=';
let session='',challenge='',parent='',job='',intent='',busy=false,signature='',version=0;
try{session=localStorage.getItem('saron.access')||''}catch{}
function setSession(value){
 session=value;version++;signature='';
 try{if(value)localStorage.setItem('saron.access',value);else localStorage.removeItem('saron.access')}catch{}
 byId('logout').hidden=!session;
 if(!session){
  byId('items').replaceChildren();byId('members').replaceChildren();
  byId('history').hidden=true;byId('team').hidden=true;
  byId('summary').textContent='See replies, follow progress and review changes before they go live.';
 }
}
async function call(op,data={}){
 const multipart=data instanceof FormData,headers={};
 if(!multipart)headers['content-type']='application/json';
 const token=session;
 if(token&&op!=='start'&&op!=='verify')headers['x-saron-session']=token;
 const res=await fetch(apiBase+op,{method:'POST',body:multipart?data:JSON.stringify(data),headers,credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000)});
 const result=await res.json();
 if(res.status===401&&token===session)setSession('');
 if(!res.ok)throw Error(result.error||'Please try again in a moment.');
 return result;
}
function node(tag,value,container){
 const n=document.createElement(tag);n.textContent=value;container.append(n);return n;
}
function action(label,container,fn){
 const b=node('button',label,container);b.type='button';b.onclick=async()=>{
  b.disabled=true;try{await fn()}catch(e){byId('notice').textContent=e.message}finally{b.disabled=false}
 };return b;
}
function identify(next){
 intent=next;challenge='';
 byId('identify').hidden=false;byId('confirm').hidden=true;byId('error').textContent='';
 byId('guidance').textContent='Use your project email to get a one-time code. No password needed.';
 if(!dialog.open)dialog.showModal();
 byId('email').focus();
}
byId('close').onclick=()=>dialog.close();
byId('again').onclick=()=>identify(intent);
byId('identify').onsubmit=async e=>{
 e.preventDefault();const button=e.submitter;button.disabled=true;byId('error').textContent='';
 try{
  const result=await call('start',{email:byId('email').value.trim()});
  challenge=result.challenge;byId('identify').hidden=true;byId('confirm').hidden=false;
  byId('guidance').textContent='If this address has access, a code will arrive by email. It lasts 10 minutes.';
  byId('continue').textContent=intent==='send'?'Verify and send':'View my requests';
  byId('code').value='';byId('code').focus();
 }catch(e){byId('error').textContent=e.message}finally{button.disabled=false}
};
byId('confirm').onsubmit=async e=>{
 e.preventDefault();const button=e.submitter;button.disabled=true;byId('error').textContent='';
 try{
  const result=await call('verify',{challenge,code:byId('code').value});
  if(!dialog.open)return;
  setSession(result.session);dialog.close();byId('code').value='';
  if(intent==='send')await submit();else await show();
 }catch(e){byId('error').textContent=e.message}finally{button.disabled=false}
};
function setParent(id='',number=''){
 parent=id;job='';byId('context').hidden=!id;
 byId('context').querySelector('span').textContent=id?'Reply to #'+number:'';
}
byId('cancel').onclick=()=>setParent();
function render(data){
 const items=byId('items'),team=byId('members'),rows=data.rows;
 items.replaceChildren();team.replaceChildren();byId('team').hidden=!data.admin;
 const pending=rows.filter(r=>r.status!=='Completed').length;
 byId('summary').textContent=rows.length?pending+' open · '+(rows.length-pending)+' completed':'No requests yet.';
 if(!rows.length)node('p','Your first message and Owain’s reply will appear here.',items);
 for(const r of rows){
  const item=node('article','',items),line=node('div','',item);line.className='line';
  const review=r.reviewable&&!r.approved&&r.status==='Needs information';
  node('strong','#'+r.number+' · '+new Date(r.created).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}),line);
  node('small',review?'Ready for review':r.status,line);
  if(data.admin&&r.author!=='owner')node('p','From '+r.author,item);
  node('p',r.details,item);
  if(r.files.length)node('small',r.files.join(' · '),item);
  if(r.reply){node('strong','Owain',item);node('p',r.reply,item)}
  if(r.proposal&&r.status!=='Completed')node('blockquote',r.proposal,item);
  for(const url of r.links||[]){
   try{const u=new URL(url);if(u.origin==='https://troedyrhiwancestors.com'){
    const a=node('a','View on website ↗',item);a.href=u.href;a.target='_blank';a.rel='noopener';
   }}catch{}
  }
  const controls=node('div','',item);controls.className='controls';
  if(review&&data.admin)action('Approve and publish',controls,async()=>{
   if(!window.confirm('Approve the changes described in request #'+r.number+' for the live website?'))return;
   await call('approve',{id:r.id,revision:r.revision});await refresh();
  });
  action('Reply',controls,()=>{setParent(r.id,r.number);message.focus();message.scrollIntoView({block:'center'})});
 }
 for(const m of data.team){
  const line=node('div','',team);line.className='line';node('span',m.email,line);
  action('Remove',line,async()=>{
   if(!window.confirm('Remove support access for '+m.email+'?'))return;
   await call('team',{email:m.email,add:false});await refresh();
  });
 }
}
async function refresh(){
 if(!session)return;
 const n=++version;
 try{
  const data=await call('history');if(n!==version)return;
  byId('notice').textContent='';
  const sig=JSON.stringify(data);
  if(sig!==signature){render(data);signature=sig}
  byId('history').hidden=false;
 }catch(e){byId('notice').textContent=e.message;statusText.textContent=e.message}
}
async function show(){
 if(!session)return identify('history');
 await refresh();
 if(session)byId('history').focus();else identify('history');
}
byId('track').onclick=byId('open').onclick=byId('refresh').onclick=show;
byId('logout').onclick=async()=>{
 try{await call('logout')}catch{}finally{setSession('');location.reload()}
};
byId('add').onsubmit=async e=>{
 e.preventDefault();const input=byId('member');
 try{await call('team',{email:input.value,add:true});input.value='';await refresh();byId('teamNote').textContent='Access granted. Share this page with them directly.'}
 catch(e){byId('teamNote').textContent=e.message}
};
function attachmentChange(){
 job='';const tray=byId('attached');tray.replaceChildren();
 if(!files.files.length)return;
 node('span',Array.from(files.files,f=>f.name).join(', '),tray);
 action('Clear files',tray,()=>{files.value='';attachmentChange()});
}
files.onchange=attachmentChange;
message.addEventListener('input',()=>{job=''});
mic.addEventListener('click',()=>{job=''});
async function submit(){
 if(busy||recognition||!message.value.trim())return;
 if(!session)return identify('send');
 const form=new FormData();job=job||crypto.randomUUID();form.set('id',job);
 form.set('area','Website');form.set('subject',message.value.trim().slice(0,120));
 form.set('details',message.value.trim());if(parent)form.set('parent',parent);
 for(const f of files.files)form.append('files',f);
 busy=true;statusText.textContent='Sending…';
 const controls=[...document.querySelectorAll('#request button,#files,#mic,#body')];
 controls.forEach(el=>el.disabled=true);
 try{
  const receipt=await call('submit',form);
  if(!receipt.number)throw Error('No confirmation received. Check My requests before retrying.');
  statusText.textContent='Request #'+receipt.number+' received. Follow it in My requests.';
  message.value='';files.value='';attachmentChange();setParent();byId('lookup').hidden=true;
  voice.textContent='You can check your words before sending.';
  await refresh();
 }catch(e){statusText.textContent=e.message;if(!session)identify('send')}
 finally{busy=false;controls.forEach(el=>el.disabled=false)}
}
byId('request').onsubmit=e=>{e.preventDefault();submit()};
setSession(session);if(session)refresh();
setInterval(()=>{if(session&&!document.hidden&&!busy)refresh()},30000);
