/*GNA-PURE-START*/
const GNA=(()=>{
 const enc=new TextEncoder(),ITER=210000,MIN_PW=7,ALPHA='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
 /* hash of the owner's master (recovery) code — the code itself is NOT in the source */
 const MASTER={"s":"y8cY8lB9m2EUJU0WsMULKg==","h":"zow9NRo3/u8tgnwFRkZA1jP6a8EqiF7ipdUDIOv9on0=","i":600000};
 const b64=u=>{let s='';u=new Uint8Array(u);for(let i=0;i<u.length;i++)s+=String.fromCharCode(u[i]);return btoa(s)};
 const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const fa=n=>String(n).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
 const en=s=>String(s).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));
 const rnd=n=>{const a=new Uint32Array(1),lim=Math.floor(4294967296/n)*n;let x;do{crypto.getRandomValues(a);x=a[0]}while(x>=lim);return x%n};
 async function pbkdf2(pw,salt,iter){
  const k=await crypto.subtle.importKey('raw',enc.encode(String(pw).normalize('NFC')),'PBKDF2',false,['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:iter},k,256))}
 async function mkHash(pw,iter=ITER){const salt=crypto.getRandomValues(new Uint8Array(16));return{s:b64(salt),h:b64(await pbkdf2(pw,salt,iter)),i:iter}}
 const same=(a,b)=>{if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a[i]^b[i];return d===0};
 async function chk(pw,rec){if(!rec)return false;return same(await pbkdf2(pw,unb64(rec.s),rec.i),unb64(rec.h))}
 /* ---- username / password / codes ---- */
 const nrmUser=u=>String(u||'').normalize('NFC').trim().toLowerCase();
 const nrmCode=c=>String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
 function genRecovery(){let c='';for(let i=0;i<20;i++)c+=ALPHA[rnd(32)];return c}
 const fmtRecovery=c=>c.replace(/(.{5})(?=.)/g,'$1-');
 function pwIssues(pw,user){
  const o=[];pw=String(pw||'');
  if(pw.length<MIN_PW)o.push('رمز عبور باید حداقل '+fa(MIN_PW)+' کاراکتر باشد.');
  if(!/\p{Lu}/u.test(pw))o.push('رمز عبور باید حداقل یک حرف بزرگ (A-Z) داشته باشد.');
  if(!/\p{Ll}/u.test(pw))o.push('رمز عبور باید حداقل یک حرف کوچک (a-z) داشته باشد.');
  if(!/\p{Nd}/u.test(pw))o.push('رمز عبور باید حداقل یک عدد داشته باشد.');
  if(!/[^\p{L}\p{N}]/u.test(pw))o.push('رمز عبور باید حداقل یک نماد غیرحرفی و غیرعددی (مثل ! @ # - _) داشته باشد.');
  const u=nrmUser(user);if(u.length>=3&&pw.toLowerCase().includes(u))o.push('رمز عبور نباید شامل نام کاربری باشد.');
  return o}
 /* ---- login guard policy (state machine) ---- */
 const LOCK=[0,60e3,300e3,900e3];       /* stage1 = 1 min, stage2 = 5 min, stage3+ = 15 min (cap) */
 const lockMs=st=>LOCK[Math.min(st,3)];
 const newGuard=()=>({fails:0,stage:0,lockUntil:0,needCaptcha:false,lastTs:0});
 const clock=(g,now)=>Math.max(now,g.lastTs||0);                 /* clock rolled back? keep the later time */
 const remain=(g,now)=>Math.max(0,(g.lockUntil||0)-clock(g,now));
 function onFail(g0,now){
  const n=clock(g0,now),g=Object.assign(newGuard(),g0,{lastTs:n}),r={locked:false,ms:0,captcha:false,suspicious:false,n:0};
  g.fails++;r.n=g.fails;
  if(g.fails===2){g.needCaptcha=true;r.suspicious=true}
  if(g.fails>=3){g.stage=Math.min(g.stage+1,3);g.lockUntil=n+lockMs(g.stage);g.fails=0;g.needCaptcha=true;r.locked=true;r.ms=lockMs(g.stage)}
  r.captcha=g.needCaptcha;r.g=g;return r}
 const onSuccess=(g,now)=>Object.assign(newGuard(),{lastTs:clock(g,now)});
 /* ---- simple limiter for secondary forms (recovery, change password): 5 fails -> 15 min ---- */
 const newLim=()=>({n:0,until:0,lastTs:0});
 const limRemain=(l,now)=>Math.max(0,(l.until||0)-Math.max(now,l.lastTs||0));
 function limFail(l0,now){const n=Math.max(now,l0.lastTs||0),l=Object.assign(newLim(),l0,{lastTs:n});l.n++;if(l.n>=5){l.n=0;l.until=n+900e3}return l}
 /* ---- offline captcha ---- */
 function mkCaptcha(){
  const t=Date.now();
  if(rnd(2)===0){
   const a=2+rnd(8),b=2+rnd(8),k=rnd(3);let q,ans;
   if(k===0){q=fa(a)+' + '+fa(b);ans=a+b}else if(k===1){const x=Math.max(a,b),y=Math.min(a,b);q=fa(x)+' − '+fa(y);ans=x-y}else{q=fa(a)+' × '+fa(b);ans=a*b}
   return{kind:'input',q:'حاصل '+q+' چند می‌شود؟',ans:String(ans),t}}
  const set=new Set();while(set.size<4)set.add(10+rnd(90));
  const ch=[...set],mx=Math.max(...ch);
  return{kind:'choice',q:'بزرگ‌ترین عدد را انتخاب کنید:',choices:ch.map(String),ans:String(mx),t}}
 const capOk=(c,v,now=Date.now())=>!!c&&now-c.t<=120e3&&en(String(v||'').trim())===c.ans;
 /* ---- tamper-evident audit chain ---- */
 async function sha(s){return[...new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('')}
 const lnk=(p,e)=>p+'|'+e.t+'|'+e.k+'|'+(e.u||'')+'|'+(e.d||'');
 async function append(list,ev,max=1000){
  const prev=list.length?list[list.length-1].h:'0',e={t:ev.t,k:ev.k,u:ev.u||'',d:ev.d||''};
  e.p=prev;e.h=(await sha(lnk(prev,e))).slice(0,16);list.push(e);
  if(list.length>max)list.splice(0,list.length-max);return e}
 async function verify(list){
  for(let i=0;i<list.length;i++){
   const e=list[i];
   if(i>0&&e.p!==list[i-1].h)return{ok:false,at:i};
   if((await sha(lnk(e.p,e))).slice(0,16)!==e.h)return{ok:false,at:i}}
  return{ok:true,at:-1}}
 return{MIN_PW,MASTER,ITER,mkHash,chk,nrmUser,nrmCode,genRecovery,fmtRecovery,pwIssues,lockMs,newGuard,remain,onFail,onSuccess,newLim,limRemain,limFail,mkCaptcha,capOk,append,verify,fa,en}})();
/*GNA-PURE-END*/

/*GNA-UI-START*/
(()=>{
 const $=id=>document.getElementById(id),E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const K={auth:'gn_auth_v1',guard:'gn_guard_v1',lim:'gn_lim_v1',log:'gn_audit_v1',sess:'gn_sess_v1',out:'gn_logout_v1'};
 const ls={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){localStorage.setItem(k,JSON.stringify(v))}};
 const ss={get(){try{return JSON.parse(sessionStorage.getItem(K.sess)||'null')}catch(e){return null}},set(v){try{v?sessionStorage.setItem(K.sess,JSON.stringify(v)):sessionStorage.removeItem(K.sess)}catch(e){}}};
 const {fa}=GNA;
 const LB={setup:'ساخت حساب',login_ok:'ورود موفق',login_fail:'ورود ناموفق',suspicious:'رفتار مشکوک',captcha_fail:'کپچای نادرست',lock:'قفل موقت ورود',logout:'خروج',timeout:'خروج بی‌فعالیتی',pw_change:'تغییر رمز',pw_change_fail:'تغییر رمز ناموفق',recover_user:'بازیابی با کد بازیابی',recover_master:'بازیابی با کد مدیر',recover_fail:'بازیابی ناموفق',recover_name:'بازیابی / تغییر نام کاربری',recovery_regen:'کد بازیابی جدید',cfg:'تغییر تنظیم امنیتی'};
 const BAD=new Set(['login_fail','suspicious','captcha_fail','lock','pw_change_fail','recover_fail','recover_master']);
 let Q=Promise.resolve();
 /* ---------- audit ---------- */
 function log(k,d,u){
  const t=Date.now(),user=u!==undefined?u:((ls.get(K.auth,null)||{}).u||'');
  Q=Q.then(async()=>{const L=ls.get(K.log,[]);await GNA.append(L,{t,k,u:user,d:d||''},1000);ls.set(K.log,L)}).catch(()=>{});return Q}
 /* ---------- gate ---------- */
 const gate=$('gnGate'),card=$('gnCard');
 let shownAt=0,inputs=0,captcha=null,tmr=0,lastU='',msg='',msgOk=false,busy=false,tout=0;
 const html=document.documentElement;
 const lock=on=>{html.classList.toggle('gn-locked',on);gate.style.display=on?'flex':'none'};
 const msgH=()=>msg?`<div class="gnm ${msgOk?'ok':''}" role="alert">${E(msg)}</div>`:'';
 function setMsg(m,ok){msg=m||'';msgOk=!!ok}
 const stop=()=>{clearInterval(tmr);tmr=0};
 function mark(){shownAt=Date.now();inputs=0}
 const IC_USER='<span class="gnic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg></span>';
 const IC_KEY='<span class="gnic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3 20 3"/><path d="m16 7 3 3"/><path d="m13.5 9.5 2 2"/></svg></span>';
 const IC_LOGIN='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/></svg>';
 function fld(id,label,type,extra){const ic=id==='gnU'?IC_USER:id==='gnR'?IC_KEY:'';const inp=`<input id="${id}" type="${type||'text'}" autocomplete="off" autocapitalize="off" spellcheck="false" ${extra||''}>`;return `<label class="gnl" for="${id}">${label}</label>`+(ic?`<div class="gni">${ic}${inp}</div>`:inp)}
 function pwField(id,label,ac){return `<label class="gnl" for="${id}">${label}</label><div class="gnp">${IC_KEY}<input id="${id}" type="password" autocomplete="${ac||'off'}" spellcheck="false"><button type="button" class="gnt" data-eye="${id}" aria-label="نمایش رمز">👁</button></div>`}
 function wireEyes(){card.querySelectorAll('[data-eye]').forEach(b=>b.onclick=()=>{const i=$(b.dataset.eye);i.type=i.type==='password'?'text':'password'})}
 const brand='<div class="gnb"><div class="gnbadge">'+IC_LOGIN+'</div><div class="gnn">ژئونگار</div><div class="gns">ورود به سامانه</div></div>';
 /* --- setup --- */
 function renderSetup(){
  stop();mark();
  card.innerHTML=brand+`<p class="gnh">برای اولین استفاده یک حساب مدیر بسازید. رمز عبور فقط به‌صورت هش روی همین دستگاه ذخیره می‌شود.</p>`+fld('gnU','نام کاربری (حداقل ۳ کاراکتر)','text','autocomplete="username" value="'+E(lastU)+'"')+pwField('gnP','رمز عبور (حداقل ۷؛ حرف بزرگ و کوچک، عدد، نماد)','new-password')+pwField('gnP2','تکرار رمز عبور','new-password')+msgH()+'<button type="button" class="gnbtn" id="gnGo">ساخت حساب</button>';
  wireEyes();$('gnGo').onclick=doSetup;card.onkeydown=e=>{if(e.key==='Enter')doSetup()}}
 async function doSetup(){
  if(busy)return;const u=GNA.nrmUser($('gnU').value),p=$('gnP').value,p2=$('gnP2').value;lastU=u;
  if(u.length<3){setMsg('نام کاربری باید حداقل ۳ کاراکتر باشد.');return renderSetup()}
  const is=GNA.pwIssues(p,u);if(is.length){setMsg(is.join(' '));return renderSetup()}
  if(p!==p2){setMsg('تکرار رمز عبور با رمز عبور یکی نیست.');return renderSetup()}
  busy=true;$('gnGo').disabled=true;$('gnGo').textContent='در حال ساخت ...';
  try{const rec=GNA.genRecovery(),ah={v:1,u,p:await GNA.mkHash(p),r:await GNA.mkHash(rec),cfg:{idle:30},t:Date.now()};
   ls.set(K.auth,ah);ls.set(K.guard,GNA.newGuard());await log('setup','ساخت حساب مدیر',u);
   busy=false;setMsg('');showRecovery(rec,()=>startSession(u,'setup'))}
  catch(e){busy=false;setMsg('خطا در ساخت حساب: '+e.message);renderSetup()}}
 function showRecovery(code,next){
  stop();const f=GNA.fmtRecovery(code);
  card.innerHTML=brand+`<p class="gnh"><b>کد بازیابی شما</b><br>این کد فقط یک بار نمایش داده می‌شود. آن را جای امن (غیر از همین گوشی) بنویسید؛ در صورت فراموشی رمز، تنها راه بازگشت است.</p><div class="gnc2" dir="ltr" id="gnRc">${E(f)}</div><div class="gnr"><button type="button" class="gnbtn g" id="gnCp">کپی کد</button></div><label class="gnck"><input type="checkbox" id="gnOk"> کد را در جای امن ذخیره کردم</label><button type="button" class="gnbtn" id="gnNx" disabled>ادامه</button>`;
  $('gnOk').onchange=()=>$('gnNx').disabled=!$('gnOk').checked;
  $('gnCp').onclick=async()=>{try{await navigator.clipboard.writeText(f);$('gnCp').textContent='کپی شد'}catch(e){const r=document.createRange();r.selectNodeContents($('gnRc'));const s=getSelection();s.removeAllRanges();s.addRange(r);$('gnCp').textContent='کد انتخاب شد؛ کپی کنید'}};
  $('gnNx').onclick=()=>{card.onkeydown=null;next()}}
 /* --- login --- */
 function renderLogin(){
  stop();mark();const g=ls.get(K.guard,GNA.newGuard()),now=Date.now(),rm=GNA.remain(g,now);
  if(g.needCaptcha&&(!captcha||Date.now()-captcha.t>120e3))captcha=GNA.mkCaptcha();
  let cap='';
  if(g.needCaptcha&&captcha){
   cap=`<div class="gncap"><div class="gnq">🛡 تأیید انسانی: ${E(captcha.q)}</div>`+(captcha.kind==='input'?`<input id="gnC" type="text" inputmode="numeric" autocomplete="off" aria-label="پاسخ کپچا">`:`<div class="gnch" id="gnCh">${captcha.choices.map(c=>`<button type="button" data-v="${c}">${fa(c)}</button>`).join('')}</div><input type="hidden" id="gnC">`)+'</div>'}
  card.innerHTML=brand+fld('gnU','نام کاربری','text','autocomplete="username" value="'+E(lastU)+'"')+pwField('gnP','رمز عبور','current-password')+`<input id="gnW" class="gnw" type="text" tabindex="-1" autocomplete="off" aria-hidden="true">`+cap+msgH()+`<div id="gnLk" class="gnm" style="display:${rm?'block':'none'}"></div><button type="button" class="gnbtn" id="gnGo">ورود</button><button type="button" class="gnlink" id="gnFg">فراموشی رمز عبور / بازیابی</button>`;
  wireEyes();$('gnU').oninput=$('gnP').oninput=$('gnU').onchange=$('gnP').onchange=()=>{inputs++;lastU=$('gnU').value};
  const ch=$('gnCh');if(ch)ch.querySelectorAll('button').forEach(b=>b.onclick=()=>{$('gnC').value=b.dataset.v;ch.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b))});
  $('gnGo').onclick=doLogin;$('gnFg').onclick=()=>{setMsg('');renderRecover()};card.onkeydown=e=>{if(e.key==='Enter')doLogin()};
  if(rm)startCount(rm)}
 function startCount(){
  const box=$('gnLk'),btn=$('gnGo'),upd=()=>{const g=ls.get(K.guard,GNA.newGuard()),r=GNA.remain(g,Date.now());
   if(r<=0){stop();setMsg('');renderLogin();return}
   const s=Math.ceil(r/1000);box.style.display='block';box.textContent='ورود موقتاً قفل است. '+fa(Math.floor(s/60))+':'+fa(String(s%60).padStart(2,'0'))+' دیگر دوباره تلاش کنید.';btn.disabled=true};
  upd();tmr=setInterval(upd,1000)}
 async function doLogin(){
  if(busy)return;const A=ls.get(K.auth,null);if(!A)return renderSetup();
  let g=ls.get(K.guard,GNA.newGuard()),now=Date.now();
  if(GNA.remain(g,now)>0)return startCount();
  const u=GNA.nrmUser($('gnU').value),p=$('gnP').value,hp=$('gnW').value,dt=now-shownAt;lastU=u;
  const sus=[];if(hp)sus.push('فیلد مخفی پر شد');if(dt<400)sus.push('ارسال بسیار سریع ('+dt+'ms)');if(!inputs&&(u||p))sus.push('بدون رویداد ورودی');
  busy=true;$('gnGo').disabled=true;
  try{
   const capVal=$('gnC')?$('gnC').value:'';
   if(g.needCaptcha){
    if(!GNA.capOk(captcha,capVal)){
     const x=GNA.onFail(g,now);ls.set(K.guard,x.g);captcha=GNA.mkCaptcha();
     await log('captcha_fail','پاسخ کپچا نادرست یا منقضی بود',u.slice(0,40));
     if(x.locked)await log('lock','قفل '+fa(x.ms/60000)+' دقیقه‌ای پس از تلاش‌های ناموفق',u.slice(0,40));
     busy=false;setMsg(x.locked?'':'پاسخ کپچا درست نیست.');return renderLogin()}}
   if(hp){const x=GNA.onFail(g,now);ls.set(K.guard,x.g);await log('suspicious','فیلد مخفی (ربات) پر شد؛ تلاش ناموفق شمرده شد',u.slice(0,40));
    if(x.locked)await log('lock','قفل '+fa(x.ms/60000)+' دقیقه‌ای',u.slice(0,40));busy=false;captcha=null;setMsg('نام کاربری یا رمز عبور درست نیست.');return renderLogin()}
   if(sus.length&&!g.needCaptcha){g.needCaptcha=true;ls.set(K.guard,g);captcha=GNA.mkCaptcha();
    await log('suspicious','رفتار مشکوک: '+sus.join('، ')+'؛ کپچا الزامی شد',u.slice(0,40));busy=false;setMsg('برای ادامه، تأیید انسانی لازم است.');return renderLogin()}
   const okU=u===A.u,okP=await GNA.chk(p,okU?A.p:{s:A.p.s,h:A.p.h,i:A.p.i});     /* the hash is always computed, even for a wrong username */
   if(okU&&okP){
    ls.set(K.guard,GNA.onSuccess(g,now));busy=false;captcha=null;setMsg('');return startSession(A.u,'login',g.needCaptcha?' (با کپچا)':'')}
   const x=GNA.onFail(g,now);ls.set(K.guard,x.g);
   await log('login_fail','تلاش ناموفق شماره '+fa(x.n)+(x.suspicious?' — بررسی رفتار مشکوک انجام شد':'')+(x.locked?' — قفل '+fa(x.ms/60000)+' دقیقه‌ای':''),u.slice(0,40));
   if(x.suspicious)await log('suspicious','دو تلاش ناموفق پیاپی؛ رفتار مشکوک بررسی شد ('+(sus.join('، ')||'بدون نشانه‌ی ربات')+') و کپچا الزامی شد',u.slice(0,40));
   if(x.locked)await log('lock','قفل '+fa(x.ms/60000)+' دقیقه‌ای',u.slice(0,40));
   if(x.captcha)captcha=GNA.mkCaptcha();
   busy=false;setMsg(x.locked?'':'نام کاربری یا رمز عبور درست نیست.');renderLogin()
  }catch(e){busy=false;setMsg('خطای غیرمنتظره: '+e.message);renderLogin()}}
 /* --- recovery (user code OR owner master code) --- */
 function renderRecover(){
  stop();mark();const l=ls.get(K.lim+'rec',GNA.newLim()),rm=GNA.limRemain(l,Date.now());
  card.innerHTML=brand+`<p class="gnh">رمز عبور یا نام کاربری را فراموش کرده‌اید؟ کد بازیابی یا کد مدیر را وارد کنید. می‌توانید نام کاربری فعلی را ببینید، یا نام کاربری و رمز جدید تعریف کنید (نام قبلی جایگزین می‌شود). هر استفاده در گزارش امنیتی ثبت می‌شود.</p>`+fld('gnR','کد بازیابی / کد مدیر','text','dir="ltr" autocomplete="off"')+fld('gnNU','نام کاربری جدید (اختیاری؛ خالی = همان نام قبلی، حداقل ۳ کاراکتر)','text','autocomplete="username"')+pwField('gnP','رمز عبور جدید (حداقل ۷؛ حرف بزرگ و کوچک، عدد، نماد)','new-password')+pwField('gnP2','تکرار رمز عبور جدید','new-password')+msgH()+(rm?`<div class="gnm">بازیابی تا ${fa(Math.ceil(rm/60000))} دقیقه‌ی دیگر قفل است.</div>`:'')+`<button type="button" class="gnbtn" id="gnGo" ${rm?'disabled':''}>بازیابی و تعیین رمز (و نام کاربری) جدید</button><button type="button" class="gnbtn g" id="gnSu" ${rm?'disabled':''}>فقط نمایش نام کاربری فعلی</button><button type="button" class="gnlink" id="gnBk">بازگشت به ورود</button>`;
  wireEyes();$('gnBk').onclick=()=>{setMsg('');renderLogin()};$('gnGo').onclick=doRecover;$('gnSu').onclick=doShowUser;card.onkeydown=e=>{if(e.key==='Enter')doRecover()}}
 /* نمایش نام کاربری فعلی پس از تأیید کد بازیابی (بدون تغییر رمز) */
 async function doShowUser(){
  if(busy)return;const A=ls.get(K.auth,null);if(!A)return renderSetup();
  let l=ls.get(K.lim+'rec',GNA.newLim());if(GNA.limRemain(l,Date.now())>0)return renderRecover();
  const code=GNA.nrmCode($('gnR').value);
  if(!code&&!$('gnR').value.trim()){setMsg('ابتدا کد بازیابی یا کد مدیر را وارد کنید.');return renderRecover()}
  busy=true;$('gnSu').disabled=true;$('gnSu').textContent='در حال بررسی ...';
  try{
   const asMaster=await GNA.chk($('gnR').value.trim(),GNA.MASTER),asUser=asMaster?false:await GNA.chk(code,A.r);
   if(!asMaster&&!asUser){ls.set(K.lim+'rec',GNA.limFail(l,Date.now()));await log('recover_fail','کد بازیابی نادرست (درخواست نمایش نام کاربری)');busy=false;setMsg('کد بازیابی درست نیست.');return renderRecover()}
   ls.set(K.lim+'rec',GNA.newLim());await log('recover_name','نمایش نام کاربری با کد بازیابی',A.u);
   busy=false;setMsg('نام کاربری شما: '+A.u,true);renderRecover()
  }catch(e){busy=false;setMsg('خطا: '+e.message);renderRecover()}}
 async function doRecover(){
  if(busy)return;const A=ls.get(K.auth,null);if(!A)return renderSetup();
  let l=ls.get(K.lim+'rec',GNA.newLim());if(GNA.limRemain(l,Date.now())>0)return renderRecover();
  const code=GNA.nrmCode($('gnR').value),p=$('gnP').value,p2=$('gnP2').value;
  const nu=GNA.nrmUser($('gnNU').value);
  if(nu&&nu.length<3){setMsg('نام کاربری جدید باید حداقل ۳ کاراکتر باشد.');return renderRecover()}
  const is=GNA.pwIssues(p,nu||A.u);if(is.length){setMsg(is.join(' '));return renderRecover()}
  if(p!==p2){setMsg('تکرار رمز عبور با رمز عبور یکی نیست.');return renderRecover()}
  busy=true;$('gnGo').disabled=true;$('gnGo').textContent='در حال بررسی ...';
  try{
   const asMaster=await GNA.chk($('gnR').value.trim(),GNA.MASTER),asUser=asMaster?false:await GNA.chk(code,A.r);   /* owner code: exact match (case + symbols) */
   if(!asMaster&&!asUser){ls.set(K.lim+'rec',GNA.limFail(l,Date.now()));await log('recover_fail','کد بازیابی نادرست');busy=false;setMsg('کد بازیابی درست نیست.');return renderRecover()}
   const rec=GNA.genRecovery(),oldU=A.u;A.p=await GNA.mkHash(p);A.r=await GNA.mkHash(rec);if(nu)A.u=nu;ls.set(K.auth,A);lastU=A.u;
   ls.set(K.guard,GNA.newGuard());ls.set(K.lim+'rec',GNA.newLim());captcha=null;
   if(nu&&nu!==oldU)await log('recover_name','نام کاربری از «'+oldU+'» به «'+nu+'» تغییر کرد',nu);
   await log(asMaster?'recover_master':'recover_user',asMaster?'بازیابی رمز با کد مدیر (ایجاد رمز و کد بازیابی جدید)':'بازیابی رمز با کد بازیابی کاربر',A.u);
   busy=false;setMsg('رمز عبور'+(nu&&nu!==oldU?' و نام کاربری':'')+' تغییر کرد. با '+(nu&&nu!==oldU?'نام کاربری «'+A.u+'» و ':'')+'رمز جدید وارد شوید.',true);showRecovery(rec,()=>renderLogin())
  }catch(e){busy=false;setMsg('خطا: '+e.message);renderRecover()}}
 /* ---------- session ---------- */
 let idleMs=30*60e3,la=Date.now(),sessUser='';
 function cfgIdle(){const A=ls.get(K.auth,null);return Math.max(5,Math.min(240,(A&&A.cfg&&A.cfg.idle)||30))*60e3}
 function startSession(u,why,extra){
  stop();sessUser=u;idleMs=cfgIdle();la=Date.now();ss.set({u,t:la,la});
  log(why==='setup'?'login_ok':'login_ok',(why==='setup'?'ورود پس از ساخت حساب':'ورود موفق')+(extra||''),u);
  card.onkeydown=null;card.innerHTML='';lock(false);window.dispatchEvent(new Event('resize'));try{if(typeof map!=='undefined')map.invalidateSize()}catch(e){}}
 function endSession(k,d){
  if(!sessUser)return;const u=sessUser;sessUser='';ss.set(null);try{localStorage.setItem(K.out,String(Date.now()))}catch(e){}
  log(k,d,u);captcha=null;setMsg(k==='timeout'?'به‌دلیل بی‌فعالیتی از حساب خارج شدید.':'');lock(true);renderLogin()}
 const touch=()=>{la=Date.now()};
 ['pointerdown','keydown','touchstart','wheel'].forEach(ev=>addEventListener(ev,touch,{passive:true,capture:true}));
 setInterval(()=>{if(!sessUser)return;if(Date.now()-la>idleMs)endSession('timeout','خروج خودکار پس از '+fa(Math.round(idleMs/60000))+' دقیقه بی‌فعالیتی');else{const s=ss.get();if(s){s.la=la;ss.set(s)}}},10000);
 document.addEventListener('visibilitychange',()=>{if(sessUser&&!document.hidden&&Date.now()-la>idleMs)endSession('timeout','خروج خودکار پس از '+fa(Math.round(idleMs/60000))+' دقیقه بی‌فعالیتی')});
 addEventListener('storage',e=>{if(e.key===K.out&&sessUser){sessUser='';ss.set(null);lock(true);setMsg('از حساب خارج شدید.');renderLogin()}});
 /* ---------- security page ---------- */
 const pg=()=>$('secBody');
 let sf='all',shown=150,chain=null;
 function fmt(t){try{return typeof jalali==='function'?jalali(new Date(t)):new Date(t).toLocaleString('fa-IR')}catch(e){return new Date(t).toLocaleString()}}
 function secOpen(){if(!sessUser)return;renderSec();openSheet('sSec','sMore')}
 async function renderSec(){
  const A=ls.get(K.auth,{}),L=ls.get(K.log,[]),g=ls.get(K.guard,GNA.newGuard());
  const cnt=k=>L.filter(e=>e.k===k).length,last=[...L].reverse().find(e=>e.k==='login_ok');
  const types=Object.keys(LB),list=L.filter(e=>sf==='all'||(sf==='bad'?BAD.has(e.k):e.k===sf)).reverse();
  const rows=list.slice(0,shown).map(e=>`<tr class="${BAD.has(e.k)?'bad':''}"><td>${E(fmt(e.t))}</td><td>${E(LB[e.k]||e.k)}</td><td dir="auto">${E(e.u)}</td><td>${E(e.d)}</td></tr>`).join('');
  pg().innerHTML=`<div class="sc"><div><b>حساب:</b> <span dir="ltr">${E(A.u||'')}</span></div><div><b>آخرین ورود موفق:</b> ${last?E(fmt(last.t)):'—'}</div><div><b>ورود ناموفق:</b> ${fa(cnt('login_fail'))} &nbsp; <b>قفل:</b> ${fa(cnt('lock'))} &nbsp; <b>مشکوک:</b> ${fa(cnt('suspicious'))} &nbsp; <b>کپچای نادرست:</b> ${fa(cnt('captcha_fail'))}</div><div id="secChain" class="sch">در حال بررسی یکپارچگی گزارش ...</div></div>
  <div class="row"><label style="flex:1">خروج خودکار بی‌فعالیتی<select id="secIdle">${[10,15,30,60,120].map(m=>`<option value="${m}" ${((A.cfg||{}).idle||30)===m?'selected':''}>${fa(m)} دقیقه</option>`).join('')}</select></label></div>
  <div class="row"><button type="button" class="btn" id="secPw">تغییر رمز عبور</button><button type="button" class="btn g" id="secRc">کد بازیابی جدید</button><button type="button" class="btn r" id="secOut">خروج</button></div>
  <div id="secForm"></div>
  <h4 style="margin:14px 0 6px">گزارش رویدادها (${fa(list.length)} از ${fa(L.length)})</h4>
  <div class="row"><select id="secF" style="flex:1"><option value="all">همه‌ی رویدادها</option><option value="bad" ${sf==='bad'?'selected':''}>فقط رویدادهای مشکوک/ناموفق</option>${types.map(k=>`<option value="${k}" ${sf===k?'selected':''}>${LB[k]}</option>`).join('')}</select><button type="button" class="btn g" id="secCsv">خروجی CSV</button></div>
  <div class="secw"><table class="sect"><thead><tr><th>زمان</th><th>رویداد</th><th>کاربر</th><th>جزئیات</th></tr></thead><tbody>${rows||'<tr><td colspan="4">رویدادی ثبت نشده است.</td></tr>'}</tbody></table></div>${list.length>shown?'<div class="row" style="justify-content:center"><button type="button" class="btn g" id="secMore">نمایش بیشتر</button></div>':''}
  <div class="box n" style="font-size:12px;margin-top:10px">گزارش حداکثر ۱۰۰۰ رویداد آخر را نگه می‌دارد و به‌صورت زنجیره‌ی هش ثبت می‌شود؛ هر دستکاری یا حذف رویداد در بالای صفحه گزارش می‌شود. رمز و کد بازیابی هرگز در گزارش نوشته نمی‌شوند.</div>`;
  $('secIdle').onchange=()=>{const a=ls.get(K.auth,{});a.cfg=a.cfg||{};a.cfg.idle=+$('secIdle').value;ls.set(K.auth,a);idleMs=cfgIdle();log('cfg','زمان خروج خودکار: '+fa(a.cfg.idle)+' دقیقه');toast('ذخیره شد')};
  $('secF').onchange=()=>{sf=$('secF').value;shown=150;renderSec()};
  const m=$('secMore');if(m)m.onclick=()=>{shown+=200;renderSec()};
  $('secCsv').onclick=()=>csv(list);$('secOut').onclick=()=>{openSheet('sSec');endSession('logout','خروج از حساب')};
  $('secPw').onclick=()=>secForm('pw');$('secRc').onclick=()=>secForm('rc');
  GNA.verify(L).then(v=>{const c=$('secChain');if(!c)return;c.textContent=v.ok?'✅ یکپارچگی گزارش تأیید شد.':'⚠️ گزارش دستکاری یا ناقص شده است (نزدیک رویداد '+fa(v.at+1)+').';c.className='sch '+(v.ok?'ok':'er')})}
 function csv(list){
  const q=s=>'"'+String(s==null?'':s).replace(/"/g,'""').replace(/^([=+\-@])/,"'$1")+'"';
  const body=['زمان,رویداد,کاربر,جزئیات',...list.map(e=>[fmt(e.t),LB[e.k]||e.k,e.u,e.d].map(q).join(','))].join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+body],{type:'text/csv;charset=utf-8'}));a.download='geonegar-security-log.csv';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)}
 function secForm(kind){
  const f=$('secForm'),pw=(id,l,ac)=>`<label class="gnl2">${l}<input id="${id}" type="password" autocomplete="${ac}"></label>`;
  f.innerHTML=`<div class="sc">${kind==='pw'?'<b>تغییر رمز عبور</b>':'<b>ساخت کد بازیابی جدید</b> (کد قبلی باطل می‌شود)'}${pw('sfC','رمز عبور فعلی','current-password')}${kind==='pw'?pw('sfN','رمز جدید (حداقل ۷؛ حرف بزرگ و کوچک، عدد، نماد)','new-password')+pw('sfN2','تکرار رمز جدید','new-password'):''}<div id="sfM" class="gnm" style="display:none"></div><div class="row"><button type="button" class="btn" id="sfGo">تأیید</button><button type="button" class="btn g" id="sfX">انصراف</button></div></div>`;
  const m=t=>{const e=$('sfM');e.style.display='block';e.textContent=t};$('sfX').onclick=()=>f.innerHTML='';
  $('sfGo').onclick=async()=>{
   const A=ls.get(K.auth,{}),l=ls.get(K.lim+'chg',GNA.newLim());
   if(GNA.limRemain(l,Date.now())>0)return m('به‌دلیل تلاش‌های ناموفق، این بخش تا '+fa(Math.ceil(GNA.limRemain(l,Date.now())/60000))+' دقیقه‌ی دیگر قفل است.');
   if(!await GNA.chk($('sfC').value,A.p)){ls.set(K.lim+'chg',GNA.limFail(l,Date.now()));await log('pw_change_fail','رمز فعلی اشتباه وارد شد');return m('رمز عبور فعلی درست نیست.')}
   ls.set(K.lim+'chg',GNA.newLim());
   if(kind==='pw'){const n=$('sfN').value,is=GNA.pwIssues(n,A.u);if(is.length)return m(is.join(' '));if(n!==$('sfN2').value)return m('تکرار رمز جدید یکی نیست.');
    A.p=await GNA.mkHash(n);ls.set(K.auth,A);await log('pw_change','رمز عبور تغییر کرد');f.innerHTML='<div class="sc ok">رمز عبور تغییر کرد.</div>';renderSecLater()}
   else{const rc=GNA.genRecovery();A.r=await GNA.mkHash(rc);ls.set(K.auth,A);await log('recovery_regen','کد بازیابی جدید ساخته شد');
    f.innerHTML=`<div class="sc"><b>کد بازیابی جدید (فقط یک بار نمایش داده می‌شود):</b><div class="gnc2" dir="ltr">${E(GNA.fmtRecovery(rc))}</div></div>`;renderSecLater()}}}
 const renderSecLater=()=>setTimeout(()=>{const g=$('secChain');if(g){const L=ls.get(K.log,[]);GNA.verify(L).then(v=>{g.textContent=v.ok?'✅ یکپارچگی گزارش تأیید شد.':'⚠️ گزارش دستکاری شده است.'})}},400);
 /* ---------- tiles in the «سایر» menu ---------- */
 function tiles(){
  const grid=$('moreGrid');if(!grid||$('bSec'))return;
  const mk=(id,ic,lb,fn)=>{const b=document.createElement('button');b.type='button';b.id=id;b.className='tile';b.innerHTML=`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ic}</svg><span>${lb}</span>`;b.onclick=fn;grid.appendChild(b)};
  mk('bSec','<path d="M12 3 4 6v6c0 4.5 3.2 7.8 8 9 4.8-1.2 8-4.5 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/>','امنیت و گزارش',secOpen);
  mk('bOut','<path d="M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4"/><path d="m16 8 4 4-4 4M20 12H9"/>','خروج',()=>{if(typeof openSheet==='function'&&$('sMore').classList.contains('show'))openSheet('sMore');endSession('logout','خروج از حساب')})}
 /* ---------- boot ---------- */
 function boot(){
  tiles();
  if(!window.crypto||!crypto.subtle||!window.localStorage){card.innerHTML=brand+'<div class="gnm">این مرورگر یا آدرس برای ورود امن مناسب نیست (به HTTPS و WebCrypto نیاز است). برنامه را از آدرس امن (HTTPS) یا localhost باز کنید.</div>';lock(true);return}
  const A=ls.get(K.auth,null);
  if(!A){lock(true);renderSetup();return}
  const s=ss.get();idleMs=cfgIdle();
  if(s&&s.u===A.u&&Date.now()-(s.la||s.t)<idleMs){sessUser=A.u;la=Date.now();lock(false);return}
  if(s)ss.set(null);lock(true);renderLogin()}
 try{boot()}catch(e){card.innerHTML='<div class="gnm">خطا در راه‌اندازی ورود: '+E(e.message)+'</div>';lock(true)}
 window.GN_SEC={open:secOpen,logout:()=>endSession('logout','خروج از حساب')};
})();
/*GNA-UI-END*/

