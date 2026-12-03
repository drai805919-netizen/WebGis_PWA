/* ---------- Tracking ("برداشت مسیر"): start / stop / resume / finish — incremental point saving + screen wake lock only ---------- */
const TK={st:'idle',id:null,name:'',pts:[],obs:[],len:0,t0:0,seq:0,watch:null,raw:null,stopPos:null,wl:null,sel:null,photo:null,weak:false};
const tkG=L.layerGroup().addTo(map),tkLine=L.polyline([],{color:'#e67e22',weight:5,opacity:.9}).addTo(tkG);
const tkMetaPut=()=>DB.st('tracks','readwrite',s=>s.put({id:TK.id,name:TK.name,st:TK.st,t0:TK.t0,len:TK.len,obs:TK.obs}));
const tkPtDel=id=>DB.st('trkpts','readwrite',s=>s.delete(IDBKeyRange.bound([id,0],[id,Infinity])));
const tkMetaDel=id=>DB.st('tracks','readwrite',s=>s.delete(id));
async function tkLock(){
 try{if(S.tkWake&&'wakeLock' in navigator){TK.wl=await navigator.wakeLock.request('screen');TK.wl.addEventListener('release',()=>{TK.wl=null;tkUI()})}}catch(e){TK.wl=null}}
function tkUnlock(){try{if(TK.wl)TK.wl.release()}catch(e){}TK.wl=null}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&TK.st==='rec'&&!TK.wl)tkLock().then(tkUI)});
function tkWatch(){
 if(TK.watch!==null)return;
 TK.watch=navigator.geolocation.watchPosition(tkFix,e=>{toast('خطای GPS در برداشت مسیر: '+(e.code===1?'اجازه موقعیت داده نشده':'موقعیت در دسترس نیست'),5000)},{enableHighAccuracy:true,maximumAge:1000,timeout:20000})}
function tkUnwatch(){if(TK.watch!==null){navigator.geolocation.clearWatch(TK.watch);TK.watch=null}}
function tkFix(p){
 const c=p.coords;TK.raw={lng:c.longitude,lat:c.latitude,acc:c.accuracy,t:Date.now()};
 if(TK.st!=='rec')return;
 TK.weak=c.accuracy>S.tkAcc;
 if(TK.weak){tkUI();return}
 const q=[c.longitude,c.latitude],l0=TK.pts[TK.pts.length-1];
 if(l0){const d=hav(l0[0],l0[1],q[0],q[1]);if(d<Math.max(S.tkStep,Math.min(c.accuracy/2,10))){tkUI();return}TK.len+=d}      /* a new line point is created only after moving at least «tkStep» meters */
 TK.pts.push(q);tkLine.addLatLng([q[1],q[0]]);
 DB.st('trkpts','readwrite',s=>s.put({tid:TK.id,i:TK.seq++,x:q[0],y:q[1],t:Date.now(),a:Math.round(c.accuracy)}));
 if(TK.pts.length%10===0)tkMetaPut();
 if(!map.getBounds().pad(-.25).contains([q[1],q[0]]))map.panTo([q[1],q[0]]);
 tkUI()}
function tkUI(){
 const s=TK.st;$('bT').classList.toggle('on',s!=='idle');
 $('tkStart').style.display=s==='idle'?'':'none';$('tkStop').style.display=s==='rec'?'':'none';
 $('tkResume').style.display=s==='pause'?'':'none';$('tkFinish').style.display=s==='pause'?'':'none';
 $('tkSug').style.display=s==='pause'?'':'none';
 if(s!=='pause')$('tkObsForm').style.display='none';
 let h=s==='idle'?'آماده — «شروع» را بزنید.':`<b>${s==='rec'?'● در حال ثبت':'⏸ متوقف'}</b> | طول: <b>${fmtD(TK.len)}</b> | نقطه: <b>${TK.pts.length}</b> | مانع: <b>${TK.obs.length}</b> | فاصله‌ی نقاط: <b>${fmtD(S.tkStep)}</b>`;
 if(s==='rec'){h+=`<br><span style="font-size:12px;color:#555">${TK.raw?'دقت GPS ±'+Math.round(TK.raw.acc)+' متر':'در انتظار GPS ...'}${TK.weak?' — <b style="color:#c0392b">سیگنال ضعیف (نقطه ثبت نمی‌شود)</b>':''} | قفل بیداری صفحه: ${TK.wl?'فعال':'غیرفعال'}</span>`}
 $('tkInfo').innerHTML=h;
 const lt=wkTracks()[0],le=$('tkLast');if(s==='idle'&&lt){le.style.display='';$('tkLastTxt').textContent='آخرین برداشت: '+lt.name+' — '+fmtD(lt.len)}else le.style.display='none'}
$('tkCopyLen').onclick=async()=>{const lt=wkTracks()[0];if(lt)toast(await copyText(String(Math.round(lt.len*10)/10))?'متراژ کپی شد: '+fmtD(lt.len):'کپی ممکن نشد',3000)};
async function tkStart(){
 if(TK.st!=='idle')return;
 if(!navigator.geolocation||!window.isSecureContext)return toast('برداشت مسیر فقط روی HTTPS با GPS کار می‌کند',6000);
 TK.id='t'+Date.now().toString(36);TK.name='برداشت مسیر '+jalali();TK.pts=[];TK.obs=[];TK.len=0;TK.seq=0;TK.t0=Date.now();TK.raw=null;
 tkG.clearLayers();tkLine.setLatLngs([]);tkG.addLayer(tkLine);
 TK.st='rec';tkWatch();await tkLock();await tkMetaPut();tkUI();toast('برداشت مسیر شروع شد؛ صفحه روشن می‌ماند',3500)}
function tkStop(){
 if(TK.st!=='rec')return;
 TK.stopPos=(TK.raw&&Date.now()-TK.raw.t<25000)?{lng:TK.raw.lng,lat:TK.raw.lat,acc:TK.raw.acc}:(TK.pts.length?{lng:TK.pts[TK.pts.length-1][0],lat:TK.pts[TK.pts.length-1][1],acc:null}:null);
 tkUnwatch();tkUnlock();TK.st='pause';tkMetaPut();tkUI();
 toast('متوقف شد — اگر مانعی هست «ثبت مانع» را بزنید',4000)}
async function tkResume(){
 if(TK.st!=='pause')return;
 TK.st='rec';TK.raw=null;tkWatch();await tkLock();tkMetaPut();tkUI();toast('ادامه برداشت مسیر',2000)}
/* --- obstacle: type + photo + note, at the point where the user stopped --- */
function tkTypes(){
 const el=$('tkTypes');el.innerHTML='';
 S.obs.forEach(t=>{const b=document.createElement('button');b.type='button';b.className='btn g';b.style.cssText='margin:2px;padding:6px 10px;font-size:12px';b.textContent=t;
  b.onclick=()=>{TK.sel=t;[...el.children].forEach(c=>{c.className='btn '+(c===b?'':'g')})};el.appendChild(b)})}
function tkObsReset(){TK.sel=null;TK.photo=null;$('tkNote').value='';$('tkThumb').style.display='none';tkTypes();$('tkObsForm').style.display='none'}
$('tkObsBtn').onclick=()=>{tkObsReset();$('tkObsForm').style.display='block'};
$('tkObsCancel').onclick=tkObsReset;
const tkSetPhoto=d=>{TK.photo=d;$('tkThumb').src=d;$('tkThumb').style.display=''};
$('tkShot').onclick=()=>shootPhoto(tkSetPhoto,$('tkCam'));
$('tkCam').onchange=async e=>{if(e.target.files[0]){try{tkSetPhoto(await photoData(e.target.files[0]))}catch(x){toast(x.message)}}e.target.value=''};
$('tkThumb').onclick=()=>{if(TK.photo)pvOpen([TK.photo],0,'عکس مانع')};
function tkObsMarker(o){
 L.marker([o.lat,o.lng],{icon:mkIcon('flag','#e67e22')}).bindTooltip(o.type+(o.note?' — '+o.note:''),{direction:'top'}).addTo(tkG)}
$('tkObsSave').onclick=async()=>{
 if(!TK.sel)return toast('نوع مانع را انتخاب کنید');
 const pos=TK.stopPos;if(!pos)return toast('موقعیت نقطه توقف در دسترس نیست');
 try{
  const ob={type:TK.sel,note:$('tkNote').value.trim(),lng:+pos.lng.toFixed(7),lat:+pos.lat.toFixed(7),t:Date.now(),photo:null};
  if(TK.photo)ob.photo=await PH.put(TK.photo);
  TK.obs.push(ob);tkObsMarker(ob);await tkMetaPut();tkObsReset();tkUI();toast('مانع «'+ob.type+'» ثبت شد',3000)
 }catch(e){toast(e.message,5000)}};
/* --- finish: result = line layer (length) + obstacle markers; stays on the map --- */
/* keeps the first/last point and every point at least «step» meters after the previously kept one */
function tkThin(P,step){
 if(P.length<3||!(step>0))return P;
 const o=[P[0]];let l=P[0];
 for(let i=1;i<P.length-1;i++){if(hav(l[0],l[1],P[i][0],P[i][1])>=step){o.push(P[i]);l=P[i]}}
 const e=P[P.length-1];
 if(o.length>1&&hav(l[0],l[1],e[0],e[1])<step*.5)o[o.length-1]=e;else o.push(e);
 return o}
async function tkFinish(){
 if(TK.st==='idle')return;
 tkUnwatch();tkUnlock();
 if(TK.pts.length<2&&!TK.obs.length){
  if(!await dlg('نقطه‌ی کافی ثبت نشده است؛ برداشت مسیر لغو شود؟'))return;
  await tkPtDel(TK.id);await tkMetaDel(TK.id);tkReset();toast('برداشت مسیر لغو شد');return}
 if(TK.pts.length>2)TK.pts=tkThin(TK.pts,S.tkStep);        /* final line follows the spacing chosen in settings */
 const fx=(TK.raw&&Date.now()-TK.raw.t<90000)?{lat:TK.raw.lat,lon:TK.raw.lng,acc:TK.raw.acc,t:TK.raw.t}:await userFix(false);
 const now=Date.now(),cum=[0];for(let i=1;i<TK.pts.length;i++)cum.push(cum[i-1]+hav(TK.pts[i-1][0],TK.pts[i-1][1],TK.pts[i][0],TK.pts[i][1]));
 const len=cum.length?cum[cum.length-1]:0,feats=[],stamp=pr=>{pr['تاریخ شمسی']=jalali();pr['زمان']=greg();return pr};
 if(TK.pts.length>=2){
  const f={type:'Feature',properties:stamp({'نام':TK.name,'برداشت':'مسیر','طول (متر)':Math.round(len*10)/10,'تعداد نقطه':TK.pts.length,'تعداد مانع':TK.obs.length,'شروع (شمسی)':jalali(new Date(TK.t0)),'پایان (شمسی)':jalali(new Date(now)),'مدت (دقیقه)':Math.round((now-TK.t0)/6000)/10}),geometry:{type:'LineString',coordinates:TK.pts.map(p=>[+p[0].toFixed(7),+p[1].toFixed(7)])}};
  applyStamp(f,fx,'ایجاد');feats.push(f)}
 TK.obs.forEach(o=>{
  let bi=-1,bd=1e18;TK.pts.forEach((p,i)=>{const d=hav(p[0],p[1],o.lng,o.lat);if(d<bd){bd=d;bi=i}});
  const pr={'نام':'مانع: '+o.type,'برداشت':'مانع','نوع مانع':o.type,'مسیر':TK.name};
  if(o.note)pr['یادداشت']=o.note;if(o.photo)pr['عکس']=o.photo;if(bi>=0)pr['فاصله از ابتدای مسیر (متر)']=Math.round(cum[bi]*10)/10;
  pr['ثبت مانع (شمسی)']=jalali(new Date(o.t));stamp(pr);
  const f={type:'Feature',properties:pr,geometry:{type:'Point',coordinates:[o.lng,o.lat]}};applyStamp(f,fx,'ایجاد');feats.push(f)});
 const L_=mkLayer(TK.name,{type:'FeatureCollection',features:feats},true,{id:++lid,color:'#e67e22',icon:'pin',on:true});
 saveL(L_);renderList();
 try{map.fitBounds(L_.lyr.getBounds(),{paddingTopLeft:[30,70],paddingBottomRight:[30,Math.round(innerHeight*.5)]})}catch(e){}
 const id=TK.id,nObs=TK.obs.length;
 await tkPtDel(id);await tkMetaDel(id);tkReset();
 toast(`برداشت مسیر پایان یافت: طول ${fmtD(len)}، ${nObs} مانع — لایه‌ی «${L_.name}» روی نقشه ماند`,7000)}
function tkReset(){
 TK.st='idle';TK.id=null;TK.pts=[];TK.obs=[];TK.len=0;TK.seq=0;TK.raw=null;TK.stopPos=null;TK.weak=false;
 tkG.clearLayers();tkLine.setLatLngs([]);tkG.addLayer(tkLine);tkObsReset();tkUI()}
$('tkStart').onclick=tkStart;$('tkStop').onclick=tkStop;$('tkResume').onclick=tkResume;$('tkFinish').onclick=tkFinish;
$('bT').onclick=()=>openSheet('sTrack');
/* unfinished track (app closed / crashed) is restored from the incrementally saved points */
async function tkRecover(){
 const ms=(await DB.st('tracks','readonly',s=>s.getAll()))||[],m=ms.find(x=>x.st==='rec'||x.st==='pause');
 if(!m)return;
 const pts=await new Promise(res=>{const out=[];let mx=-1;
  try{const q=DB.db.transaction('trkpts').objectStore('trkpts').openCursor(IDBKeyRange.bound([m.id,0],[m.id,Infinity]));
   q.onsuccess=()=>{const c=q.result;if(c){out.push([c.value.x,c.value.y]);mx=Math.max(mx,c.value.i);c.continue()}else res({out,mx})};q.onerror=()=>res({out,mx})}catch(e){res({out,mx})}});
 TK.id=m.id;TK.name=m.name;TK.t0=m.t0;TK.obs=m.obs||[];TK.pts=pts.out;TK.seq=pts.mx+1;TK.len=0;
 for(let i=1;i<TK.pts.length;i++)TK.len+=hav(TK.pts[i-1][0],TK.pts[i-1][1],TK.pts[i][0],TK.pts[i][1]);
 TK.st='pause';TK.stopPos=TK.pts.length?{lng:TK.pts[TK.pts.length-1][0],lat:TK.pts[TK.pts.length-1][1],acc:null}:null;
 tkG.clearLayers();tkLine.setLatLngs(TK.pts.map(p=>[p[1],p[0]]));tkG.addLayer(tkLine);TK.obs.forEach(tkObsMarker);
 tkMetaPut();tkUI();toast('برداشت مسیر نیمه‌تمام بازیابی شد ('+fmtD(TK.len)+') — در منوی «برداشت مسیر» ادامه یا پایان دهید',9000)}

/* ---------- Work log ("ثبت کار"): one button takes the tracked length as the measured quantity ---------- */
function wkTracks(){
 const out=[];
 layers.forEach(L_=>L_.geo.features.forEach(f=>{const p=f.properties;if(p&&p['برداشت']==='مسیر'&&f.geometry&&f.geometry.type==='LineString')out.push({L_,f,len:+p['طول (متر)']||0,name:p['نام']||L_.name,t:String(p['زمان']||'')})}));
 return out.sort((a,b)=>b.t.localeCompare(a.t))}
let wkList=[];
function wkInit(){
 wkList=wkTracks();const el=$('wTrk');
 el.innerHTML=wkList.length?wkList.map((x,i)=>`<option value="${i}">${esc(x.name)} — ${fmtD(x.len)}</option>`).join(''):'<option value="">برداشتی وجود ندارد</option>';
 $('wTake').disabled=!wkList.length;
 if(!$('wLen').value&&wkList.length){$('wLen').value='';}}
$('wTake').onclick=()=>{
 const x=wkList[+$('wTrk').value];if(!x)return toast('ابتدا یک «برداشت مسیر» انجام دهید');
 $('wLen').value=(Math.round(x.len*10)/10).toString();$('wLen').dataset.trk=$('wTrk').value;
 toast('متراژ از برداشت مسیر برداشت شد: '+fmtD(x.len),3000)};
$('wLen').oninput=()=>{delete $('wLen').dataset.trk};
$('wSave').onclick=async()=>{
 const typ=$('wType').value.trim(),len=parseFloat(norm($('wLen').value).replace(',','.'));
 if(!typ)return toast('نوع کار را وارد کنید');
 if(!(len>=0))return toast('متراژ را وارد کنید یا «برداشت طول از برداشت مسیر» را بزنید');
 const fx=await userFix(true);if(!fx)return;
 const tr=$('wLen').dataset.trk!==undefined?wkList[+$('wLen').dataset.trk]:null;
 const pr={'نام':typ,'نوع کار':typ,'متراژ (متر)':Math.round(len*10)/10,'تاریخ شمسی':jalali(),'زمان':greg()};
 const nt=$('wNote').value.trim();if(nt)pr['توضیحات']=nt;if(tr)pr['برداشت مرجع']=tr.name;
 let geom;
 if(tr)geom=JSON.parse(JSON.stringify(tr.f.geometry));
 else if(fx&&!fx.none)geom={type:'Point',coordinates:[+fx.lon.toFixed(7),+fx.lat.toFixed(7)]};
 else{const c=map.getCenter();geom={type:'Point',coordinates:[+c.lng.toFixed(7),+c.lat.toFixed(7)]}}
 const f={type:'Feature',properties:pr,geometry:geom};applyStamp(f,fx,'ایجاد');
 let W=layers.find(l=>l.user&&l.name==='ثبت کار');
 if(!W)W=mkLayer('ثبت کار',{type:'FeatureCollection',features:[]},true,{id:++lid,color:'#16a085',icon:'flag',on:true});
 if(!W.on){W.on=true;W.lyr.addTo(map)}
 W.geo.features.push(f);rebuild(W);
 $('wType').value='';$('wLen').value='';$('wNote').value='';delete $('wLen').dataset.trk;
 toast('کار «'+typ+'» با متراژ '+fmtD(len)+' ثبت شد',4000)};
$('bW').onclick=()=>openSheet('sWork');
tkUI();
