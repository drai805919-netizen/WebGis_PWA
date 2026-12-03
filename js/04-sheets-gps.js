/* ---------- Sheets ---------- */
const sheets=['sLayers','sCount','sMark','sRule','sSave','sEdit','sSearch','sRoute','sBackup','sSnap','sBase','sId','sTrack','sWork','sOffline','sMore','sFix','sSet','sPrx','sGuide','sTbl','sSec','sReport'];
function openSheet(id,from){
 if($(id).classList.contains('peek')&&$(id).classList.contains('show')){sheetPeek(id,false);return}
 const was=$(id).classList.contains('show')||(id==='sMark'&&mkMode);
 if(!was)NAVP[id]=from||NAV_PD[id]||null;
 sheets.forEach(s=>$(s).classList.remove('show'));
 setMk(false);
 if(!was){if(id==='sMark'){setMk(true);mkTypeSet(mkType);$('sMark').classList.add('show')}else $(id).classList.add('show')}
 setDraw(id==='sCount'&&!was);setRuler(id==='sRule'&&!was);setEd(id==='sEdit'&&!was);setRt(id==='sRoute'&&!was);setId(id==='sId'&&!was);
 if(id==='sSave'&&!was)renderSave();
 if(id==='sSearch'&&!was)refreshCols();
 if(id==='sBackup'&&!was)bkInfo();
 if(id==='sSnap'&&!was)snapInit();
 if(id==='sLayers'&&!was)bsRender();mbRender();
 if(id==='sBase'&&!was)bsForm();
 if(id==='sOffline'&&!was)ofInit();
 if(id==='sTrack'&&!was)tkUI();
 if(id==='sWork'&&!was)wkInit();
 if(id==='sSet'&&!was)setLoad();
 if(id==='sGuide'&&!was)guideLoad();
 if(id==='sFix'&&!was)fxInit();
 if(id==='sReport'&&!was)rpInit();
 if(id==='sPrx'&&!was){pxLayersUI();pxUI()}
 $('cross').style.display=(mkMode||ruler||ed.active||rt.active||(idm.active&&idm.phase==='draw'))?'none':''}
$('bL').onclick=()=>openSheet('sLayers');
$('bC').onclick=()=>openSheet('sCount');
$('bMk').onclick=()=>openSheet('sMark');
$('bR').onclick=()=>openSheet('sRule');
$('bS').onclick=()=>openSheet('sSave');
$('bE').onclick=()=>openSheet('sEdit');
$('bB').onclick=()=>openSheet('sBackup');
$('tSearch').onclick=()=>{srTab('sr');openSheet('sSearch')};
function srTab(p){$('srPane').style.display=p==='sr'?'':'none';$('goPane').style.display=p==='go'?'':'none';document.querySelectorAll('#srTabs button').forEach(b=>b.classList.toggle('on',b.dataset.p===p))}
$('srTabs').onclick=e=>{const b=e.target.closest('button');if(b)srTab(b.dataset.p)};
$('sScanBtn').onclick=()=>startScan();

/* ---------- GPS ---------- */
let meM=null,meC=null,watchId=null,myPos=null,first=true,myFix=null;
$('bM').onclick=ev=>{if(ev&&ev.preventDefault)ev.preventDefault();
 if(!navigator.geolocation)return toast('این مرورگر GPS را پشتیبانی نمی‌کند');
 if(!window.isSecureContext){toast('GPS فقط روی HTTPS یا localhost کار می‌کند. آدرس فعلی ('+location.protocol+') امن نیست؛ فایل را روی یک میزبان HTTPS بارگذاری کنید.',9000);$('gps').textContent='نیاز به HTTPS';return}
 if(watchId!==null){if(myPos)map.setView(myPos,Math.max(map.getZoom(),16));return}
 $('gps').textContent='در حال یافتن...';
 watchId=navigator.geolocation.watchPosition(p=>{
  myPos=[p.coords.latitude,p.coords.longitude];myFix={lat:p.coords.latitude,lon:p.coords.longitude,acc:p.coords.accuracy,t:Date.now()};
  if(!meM){meM=L.marker(myPos,{icon:L.divIcon({className:'',html:'<div class="me"></div>',iconSize:[16,16],iconAnchor:[8,8]})}).addTo(map);
   meC=L.circle(myPos,{radius:p.coords.accuracy,weight:1,color:'#1a73e8',fillOpacity:.1}).addTo(map)}
  else{meM.setLatLng(myPos);meC.setLatLng(myPos).setRadius(p.coords.accuracy)}
  $('gps').textContent='GPS ±'+Math.round(p.coords.accuracy)+'m';$('gps').className='pill';
  $('bM').classList.add('on');
  if(first){map.setView(myPos,16);first=false}
    updNav()},
  e=>{toast('خطای GPS: '+(e.code===1?'مرورگر اجازه موقعیت نداده (تنظیمات سایت یا آدرس ناامن)':e.code===2?'موقعیت در دسترس نیست؛ فضای باز را امتحان کنید':'زمان دریافت موقعیت تمام شد'),7000);if(watchId!==null)navigator.geolocation.clearWatch(watchId);$('gps').textContent='GPS خاموش';$('gps').className='pill off';watchId=null;first=true;$('bM').classList.remove('on')},
  {enableHighAccuracy:true,maximumAge:2000,timeout:120000})};
