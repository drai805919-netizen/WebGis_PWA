/* ---------- Navigation: page / panel headers with back arrow, hardware-back support, "move the map to pick" ---------- */
const hs={stk:[],ign:0};
function hsPush(n){try{history.pushState({h:n},'')}catch(e){}hs.stk.push(n)}
function hsPop(n){const i=hs.stk.lastIndexOf(n);if(i<0)return;hs.stk.splice(i,1);hs.ign++;try{history.back()}catch(e){hs.ign--}}
addEventListener('popstate',()=>{
 if(hs.ign>0){hs.ign--;return}
 const n=hs.stk.pop();
 if(n==='pv')pvHide();else if(n==='pk')pickEnd(false);else if(n==='idpk')idPkEnd(false);else if(n==='mkpk')mkPickCancelDo();else if(n==='nav')navBack();else if(n==='spl')splitHide(true)});
const NAVP={},NAV_PD={sBase:'sLayers',sOffline:'sLayers',sFix:'sMore',sSet:'sMore',sBackup:'sMore',sSave:'sMore',sEdit:'sMore',sRule:'sMore',sPrx:'sMore',sGuide:'sMore',sSnap:'sEdit',sTbl:'sLayers',sSec:'sMore'};
const PAGES=['sSec','sTbl','sGuide','sSet','sLayers','sBackup','sSave','sBase','sOffline','sFix','sSnap','sSearch','sWork'];
const SH_TITLE={sRule:'📏 خط‌کش',sEdit:'✏️ ویرایش عوارض',sMore:'☰ سایر'};
const ARROW='<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h16M14 6l6 6-6 6"/></svg>';
const anySheet=()=>sheets.some(s=>$(s).classList.contains('show'));
function navBack(){
 const cur=sheets.find(s=>$(s).classList.contains('show'))||(mkMode?'sMark':null);
 if(!cur)return;
 const par=NAVP[cur]||null;
 openSheet(cur);                       /* closes the current page (it is open) */
 if(par&&!$(par).classList.contains('show'))openSheet(par)}
function navSync(){
 if(PK.active||pv.open)return;
 const open=anySheet()||mkMode;
 if(open&&!hs.stk.includes('nav'))hsPush('nav');
 else if(!open&&hs.stk.includes('nav'))hsPop('nav')}
sheets.forEach(id=>{
 const el=$(id),h3=el.querySelector(':scope>h3'),t=h3?h3.textContent:(SH_TITLE[id]||'');
 el.classList.add(PAGES.includes(id)?'page':'panel');
 const hd=document.createElement('div');hd.className='shd';
 hd.innerHTML='<button type="button" class="back" aria-label="برگشت">'+ARROW+'</button><span class="ttl"></span>';
 hd.querySelector('.ttl').textContent=SH_TITLE[id]||t;
 hd.querySelector('.back').onclick=()=>navBack();
 if(h3)h3.remove();
 el.insertBefore(hd,el.firstChild)});
{const mo=new MutationObserver(navSync);sheets.forEach(s=>mo.observe($(s),{attributes:true,attributeFilter:['class']}))}

/* ---------- Drag handle on every sheet: pull down -> only a thin strip stays (map fully visible); tap / pull up / its menu button -> back ---------- */
function sheetPeek(id,on){const el=$(id);el.classList.toggle('peek',on);el.style.transform='';el.style.transition=''}
sheets.forEach(id=>{
 const el=$(id),hd=el.querySelector(':scope>.shd'),gh=document.createElement('div');
 gh.className='gh';gh.innerHTML='<i></i>';gh.setAttribute('role','button');gh.setAttribute('aria-label','کشیدن برای مخفی یا نمایش کادر');
 hd.insertBefore(gh,hd.firstChild);
 let y0=null,dy=0,moved=false;
 gh.addEventListener('pointerdown',e=>{y0=e.clientY;dy=0;moved=false;try{gh.setPointerCapture(e.pointerId)}catch(_){}el.style.transition='none'});
 gh.addEventListener('pointermove',e=>{
  if(y0===null)return;dy=e.clientY-y0;if(Math.abs(dy)>6)moved=true;
  if(!el.classList.contains('peek')&&dy>0)el.style.transform='translateY('+dy+'px)'});
 const end=()=>{
  if(y0===null)return;y0=null;
  if(el.classList.contains('peek')){if(!moved||dy<-30)sheetPeek(id,false);return}
  if(dy>70)sheetPeek(id,true);
  else{el.style.transition='transform .18s';el.style.transform=''}};
 gh.addEventListener('pointerup',end);gh.addEventListener('pointercancel',end)});
{const mo2=new MutationObserver(ms=>ms.forEach(m=>{const el=m.target;if(!el.classList.contains('show')&&el.classList.contains('peek')){el.classList.remove('peek');el.style.transform='';el.style.transition=''}}));
 sheets.forEach(s=>mo2.observe($(s),{attributes:true,attributeFilter:['class']}))}

/* ---- pick a point by moving the map under a fixed pin (Neshan style) ---- */
const PK={active:false,cb:null,restore:[]};
const pkStop=e=>e.stopPropagation();
function pickMap(o){
 if(PK.active)return;
 PK.active=true;PK.cb=o.onPick||null;
 PK.restore=[...document.querySelectorAll('.sheet.show')].map(e=>e.id);
 PK.restore.forEach(id=>$(id).classList.remove('show'));
 PK.mk=mkMode;
 $('pickTitle').textContent=o.title||'برای انتخاب، نقشه را تکان دهید';
 $('pickOk').textContent=o.ok||'انتخاب';
 if(o.init)map.setView(o.init,Math.max(map.getZoom(),16));
 $('pick').style.display='block';$('bar').style.display='none';$('cross').style.display='none';
 map.getContainer().addEventListener('click',pkStop,true);map.getContainer().addEventListener('dblclick',pkStop,true);
 hsPush('pk')}
function pickEnd(ok){
 if(!PK.active)return;
 const ll=map.getCenter(),cb=PK.cb;
 PK.active=false;PK.cb=null;
 $('pick').style.display='none';$('bar').style.display='';
 map.getContainer().removeEventListener('click',pkStop,true);map.getContainer().removeEventListener('dblclick',pkStop,true);
 hsPop('pk');
 PK.restore.forEach(id=>$(id).classList.add('show'));
 $('cross').style.display=(mkMode||ruler||ed.active||rt.active||(idm.active&&idm.phase==='draw'))?'none':'';
 navSync();
 if(ok&&cb)cb(ll)}
$('pickBack').onclick=()=>pickEnd(false);
$('pickOk').onclick=()=>pickEnd(true);
$('pickMe').onclick=async()=>{
 toast('در حال دریافت موقعیت GPS ...',3000);
 const fx=await getFixNow();
 if(!fx)return toast('موقعیت GPS در دسترس نیست؛ GPS را روشن کنید',4000);
 map.setView([fx.lat,fx.lon],Math.max(map.getZoom(),17))};

/* ---- use the picker for single-point selections ---- */
/* «نشانگر»: مستقیم کادر ثبت با سه تب نقطه / خط / چندضلعی باز می‌شود (بدون مرحله‌ی «انتخاب محل» جداگانه) */
$('bMk').onclick=()=>openSheet('sMark');
function rtPickMap(w){
 pickMap({title:(w==='A'?'مبدأ':'مقصد')+' را انتخاب کنید — نقشه را تکان دهید',ok:w==='A'?'انتخاب مبدأ':'انتخاب مقصد',
  onPick:ll=>{rtSet(w,ll);const other=w==='A'?'B':'A';if(!rt[other])setTimeout(()=>rtPickMap(other),300)}})}
$('rtA').onclick=()=>rtPickMap('A');
$('rtB').onclick=()=>rtPickMap('B');
/* ---- Identify: pick vertices by tapping the map; the form is hidden until "تأیید" (min: point 1, line 2, polygon 3) ---- */
const ID_MIN={point:1,line:2,poly:3};
function idPkUpd(){
 const n=idm.pts.length,t=idm.tool,mn=ID_MIN[t];
 $('idPkMsg').innerHTML=t==='point'?(n?'نقطه مرکز انتخاب شد؛ برای جابه‌جایی دوباره ضربه بزنید یا نقطه را بکشید.':'روی نقشه ضربه بزنید تا نقطه مرکز مشخص شود.')
  :`رأس <b>${n}</b> از حداقل <b>${mn}</b> — روی نقشه ضربه بزنید`+(n>=mn?' (رأس بیشتر هم می‌توانید اضافه کنید)':'');
 $('idPkOk').disabled=n<mn;
 $('idPkOk').textContent='تأیید'+(n?` (${n} ${t==='point'?'نقطه':'رأس'})`:'');
 $('idPkRL').textContent=ID_LBL[t];
 if(document.activeElement!==$('idPkR'))$('idPkR').value=$('idR').value}
function idPkStart(){
 if(idm.phase!=='draw')return toast('برای رسم جدید «پاک» را بزنید');
 idm.picking=true;idm.pkSnap=idm.pts.slice();
 $('sId').classList.add('idhide');$('bar').style.display='none';$('idPk').classList.add('show');
 hsPush('idpk');idPkUpd();idDraw()}
function idPkEnd(ok){
 if(!idm.picking)return;
 if(!ok){idm.pts=idm.pkSnap||[];idDraw()}
 idm.picking=false;
 $('idPk').classList.remove('show');$('sId').classList.remove('idhide');$('bar').style.display='';
 hsPop('idpk');navSync();idInfo()}
$('idPick').onclick=idPkStart;
$('idPkOk').onclick=()=>idPkEnd(true);$('idPkCancel').onclick=()=>idPkEnd(false);
$('idPkUndo').onclick=()=>{idm.pts.pop();idDraw()};
$('idPkR').oninput=()=>{$('idR').value=$('idPkR').value;idDraw()};

/*PURE-START*/
