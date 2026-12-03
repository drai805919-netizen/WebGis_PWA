/* ---------- In-app camera (reliable: does not depend on the browser's capture attribute) ---------- */
let camStream=null,camRes=null,camFace='environment';
async function camStart(){
 if(camStream){camStream.getTracks().forEach(t=>t.stop());camStream=null}
 camStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:camFace},width:{ideal:1920},height:{ideal:1080}},audio:false});
 const v=$('camV');v.srcObject=camStream;await v.play().catch(()=>{})}
function camClose(val){
 if(camStream){camStream.getTracks().forEach(t=>t.stop());camStream=null}
 $('camV').srcObject=null;$('cam').style.display='none';
 if(camRes){const r=camRes;camRes=null;r(val)}}
function camOpen(){
 if(!window.isSecureContext||!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)return Promise.resolve(false);
 return new Promise(res=>{camRes=res;$('cam').style.display='block';
  camStart().catch(e=>{camClose(false);toast('دوربین باز نشد ('+(e.name==='NotAllowedError'?'اجازه دوربین داده نشد':e.message)+')؛ از انتخاب فایل استفاده کنید',5000)})})}
$('camX').onclick=()=>camClose(null);
$('camSw').onclick=async()=>{camFace=camFace==='environment'?'user':'environment';try{await camStart()}catch(e){toast('تعویض دوربین ممکن نشد')}};
$('camShot').onclick=()=>{const v=$('camV');if(!v.videoWidth)return toast('دوربین هنوز آماده نیست');
 const k=Math.min(1,1024/Math.max(v.videoWidth,v.videoHeight)),c=document.createElement('canvas');
 c.width=Math.round(v.videoWidth*k);c.height=Math.round(v.videoHeight*k);c.getContext('2d').drawImage(v,0,0,c.width,c.height);camClose(c.toDataURL('image/jpeg',.72))};
async function shootPhoto(cb,fb){const r=await camOpen();if(r===false){if(fb)fb.click();return}if(r)cb(r)}
function rmPend(){if(pend){map.removeLayer(pend);pend=null}}
let mkPicking=false;
let ln={pts:[],grp:L.layerGroup(),shape:null,mks:[]};
function lnReset(){ln.pts=[];ln.grp.clearLayers();ln.shape=null;ln.mks=[];try{map.removeLayer(ln.grp)}catch(e){}}
function mkPickDockUI(){
 const n=mkType==='ln'?ln.pts.length:mkType==='pg'?pg.pts.length:0;
 const isPoint=mkType==='pt',nm=mkType==='ln'?'خط':'چندضلعی';
 const mn=mkType==='ln'?2:3;
 $('mkPickStatus').innerHTML=isPoint
  ?'برای انتخاب مکان، نقشه را حرکت دهید'
  :`رأس <b>${n}</b> از حداقل <b>${mn}</b> — روی نقشه ضربه بزنید`+(n>=mn?' (رأس بیشتر هم می‌توانید اضافه کنید)':'')+' | رأس‌ها با کشیدن جابه‌جا می‌شوند';
 $('mkPickOk').textContent='انتخاب این مکان';
 $('mkPickOk').style.display=isPoint?'':'none';
 $('mkPickUndo').style.display=isPoint?'none':'';
 $('mkPickClear').style.display='none';
 $('mkPickDock').querySelector('.mkPickActions').classList.toggle('l3',!isPoint);
 $('mkPickFinish').style.display=isPoint?'none':'';
 $('mkPickUndo').disabled=n===0;
 $('mkPickClear').disabled=n===0;
 $('mkPickFinish').disabled=n<(mkType==='ln'?2:3);
 $('mkPickFinish').textContent='تأیید'+(n?` (${n} رأس)`:'');
}
function mkPickStart(){
 if(!mkMode)return;
 if(mkType==='pt'&&mkPoint)mkPoint=null;
 mkPicking=true;mkSnap={ln:ln.pts.slice(),pg:pg.pts.slice()};hsPush('mkpk');
 $('sMark').classList.remove('show');
 $('bar').style.display='none';
 $('cross').style.display='none';
 $('mkCenterPin').style.display=mkType==='pt'?'block':'none';
 $('mkPickDock').style.display='flex';
 FH.moveMode=false;if(mkType==='ln'&&!ln.pts.length)FH.stack.ln=[];if(mkType==='pg'&&!pg.pts.length)FH.stack.pg=[];fhApply();
 mkPickDockUI();
 map.invalidateSize({pan:false});
}
let mkSnap=null;
function mkPickStop(){
 if(mkPicking)hsPop('mkpk');
 mkPicking=false;FH.moveMode=false;fhEnd(false);fhApply();
 $('mkPickDock').style.display='none';
 $('mkCenterPin').style.display='none';
 $('cross').style.display=mkMode?'none':'';
 $('bar').style.display='';
}
function mkPickConfirm(){
 if(!mkPicking)return;
 const ll=map.getCenter();
 if(mkType==='pt'){
  mkPoint=ll;
  mkPickStop();
  pg.phase='form';mkUI();$('sMark').classList.add('show');
  return;
 }
 if(mkType==='ln')lnAdd(ll);
 else pgClick(ll);
 mkPickDockUI();
}
$('mkPick').onclick=mkPickStart;
$('mkPickOk').onclick=mkPickConfirm;
$('mkPickUndo').onclick=()=>{if(!mkPicking)return;mkUndo();mkPickDockUI()};
$('mkPickClear').onclick=()=>{if(!mkPicking)return;mkClear();mkPickDockUI()};
$('mkPickFinish').onclick=()=>{if(!mkPicking)return;mkPickStop();mkFinish()};
function mkPickCancelDo(){
 if(!mkPicking)return;
 mkPickStop();
 /* مثل «انصراف» در شناسایی: رأس‌های ثبت‌شده‌ی پیش از ورود به حالت انتخاب برمی‌گردند */
 if(mkType==='ln'){ln.pts=(mkSnap&&mkSnap.ln)||[];lnDraw()}
 else if(mkType==='pg'){pg.pts=(mkSnap&&mkSnap.pg)||[];pgMarkers();pgShape()}
 else mkPoint=null;
 pg.phase='draw';mkUI();$('sMark').classList.add('show');
}
$('mkPickCancel').onclick=mkPickCancelDo;
function setMk(on){
 mkMode=on;$('bMk').classList.toggle('on',on);
 if(!on){if(mkPicking)mkPickStop();rmPend();pgReset();lnReset();$('sMark').classList.remove('mini');try{if(!(idm.active&&idm.phase==='draw'))map.getContainer().style.cursor=''}catch(e){}}
}
function updPend(){if(!pend)return;const p=pend.getLatLng(),u=UTM.fwd(p.lat,p.lng);
 $('mInfo').innerHTML=`طول: <b dir="ltr">${p.lng.toFixed(6)}</b> | عرض: <b dir="ltr">${p.lat.toFixed(6)}</b><br>UTM (زون 39N): <b dir="ltr">${u.E.toFixed(0)} / ${u.N.toFixed(0)}</b>`}
map.on('click',e=>{
 if(idm.active&&idm.phase==='draw'&&idm.tab!=='sel'){idClick(e.latlng);return}
 if(mkMode){if(mkPicking){if(mkType!=='pt'&&pg.phase==='draw'){if(mkType==='ln')lnAdd(e.latlng);else pgClick(e.latlng);mkPickDockUI()}return}}
 else if(ruler){rp.push(e.latlng);rDraw()}
 else if(ed.active&&ed.mode==='line')addVertex(e.latlng);
 else if(ed.active&&ed.mode==='point')putPP(e.latlng)
 else if(rt.active&&rt.pick)rtSet(rt.pick,e.latlng)});
map.on('popupopen',e=>{if(mkMode||ruler||drawing||(idm.active&&idm.phase==='draw')||(ed.active&&ed.mode!=='attr')||rt.pick)e.popup.remove()});
map.on('moveend',()=>{if(ed.active&&ed.pts.length)edDraw()});
$('mCancel').onclick=()=>{if(mkPicking)mkPickStop();rmPend();pgReset();lnReset();$('sMark').classList.remove('show');$('sMark').classList.remove('mini')};
$('mCenter').onclick=()=>{if(mkType==='pg')return savePoly();if(mkType==='ln')return saveLine();if(!mkPoint)return toast('ابتدا مکان را روی نقشه تأیید کنید');return addMarker(mkPoint.lat,mkPoint.lng)};
$('mMe').onclick=async()=>{const fx=await getFixNow();if(!fx)return toast('موقعیت GPS در دسترس نیست؛ GPS را روشن کنید');mkPoint=L.latLng(fx.lat,fx.lon);map.panTo([fx.lat,fx.lon]);pg.phase='form';mkUI();$('sMark').classList.add('show')};
