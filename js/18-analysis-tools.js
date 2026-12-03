/* ---------- Count points in polygon ---------- */
let drawing=false,verts=[],dLine=L.polyline([],{color:'#c0392b',weight:2,dashArray:'5 5'}),dPts=L.layerGroup(),dPoly=null;
function setDraw(on){drawing=on;$('bC').classList.toggle('on',on);if(on){dLine.addTo(map);dPts.addTo(map);map.getContainer().style.cursor='crosshair'}else map.getContainer().style.cursor=''}
map.on('click',e=>{
 if(!drawing)return;verts.push(e.latlng);dLine.setLatLngs(verts);
 L.circleMarker(e.latlng,{radius:4,color:'#c0392b'}).addTo(dPts)});
$('cUndo').onclick=()=>{verts.pop();dLine.setLatLngs(verts);dPts.clearLayers();verts.forEach(v=>L.circleMarker(v,{radius:4,color:'#c0392b'}).addTo(dPts))};
$('cClear').onclick=()=>{verts=[];dLine.setLatLngs([]);dPts.clearLayers();if(dPoly){map.removeLayer(dPoly);dPoly=null}$('cRes').innerHTML=''};
$('cDone').onclick=()=>{
 if(verts.length<3)return toast('حداقل ۳ رأس لازم است');
 const ring=verts.map(v=>[v.lng,v.lat]);ring.push(ring[0]);
 const poly=turf.polygon([ring]);
 if(dPoly)map.removeLayer(dPoly);
 dPoly=L.geoJSON(poly,{style:{color:'#c0392b',weight:2,fillOpacity:.1}}).addTo(map);
 dLine.setLatLngs([]);dPts.clearLayers();
 const area=turf.area(poly);let html=`<div style="margin-top:8px">مساحت: <b>${area>1e6?(area/1e6).toFixed(3)+' کیلومتر مربع':area.toFixed(0)+' متر مربع'}</b></div>`;
 let any=false,tot=0;const found=[];
 layers.forEach(L_=>{
  if(L_.res)return;
  const pts=[];turf.flattenEach(L_.geo,f=>{if(f.geometry.type==='Point')pts.push(f)});
  if(!pts.length)return;any=true;
  const inside=turf.pointsWithinPolygon(turf.featureCollection(pts),poly).features,c=inside.length;tot+=c;found.push({L_,feats:inside});
  html+=`<div class="lay"><b>${esc(L_.name)}</b>تعداد نقاط داخل: <b>${c}</b> از ${pts.length}</div>`});
 if(!any)html+='<div style="color:#a5281b">لایه نقطه‌ای بارگذاری نشده است.</div>';
 else html+=`<div>جمع کل: <b>${tot}</b></div>`;
 $('cRes').innerHTML=html;verts=[];setDraw(false);
 if(any)cRegister(poly,area,found,tot)};


/* ---------- Dates: Shamsi = YYYY-MM-DD HH:MM  |  Gregorian = YYYY-MM-DD HH:MM:SS  (Asia/Tehran time) ---------- */
function tehParts(d,loc){const o={};new Intl.DateTimeFormat(loc,{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(d).forEach(p=>o[p.type]=p.value);return o}
function jalali(d=new Date()){try{const o=tehParts(d,'fa-IR-u-ca-persian');return `${o.year}-${o.month}-${o.day} ${o.hour}:${o.minute}`}catch(e){return''}}
function greg(d=new Date()){try{const o=tehParts(d,'en-US-u-ca-gregory-nu-latn');return `${o.year}-${o.month}-${o.day} ${o.hour}:${o.minute}:${o.second}`}catch(e){return d.toISOString().slice(0,19).replace('T',' ')}}
const DATE_KEYS=['تاریخ شمسی','تاریخ ویرایش','زمان'];
function migVal(k,v){
 if(typeof v!=='string')return v;
 if(k==='تاریخ شمسی'||k==='تاریخ ویرایش'){const m=v.match(/^([0-9۰-۹]{4})[\/-]([0-9۰-۹]{2})[\/-]([0-9۰-۹]{2})\s*-?\s*([0-9۰-۹]{2}:[0-9۰-۹]{2})$/);if(m)return `${m[1]}-${m[2]}-${m[3]} ${m[4]}`}
 if(k==='زمان'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(v)){const d=new Date(v);if(!isNaN(d))return greg(d)}
 return v}
function migDates(geo){let n=0;((geo&&geo.features)||[]).forEach(f=>{const p=f&&f.properties;if(!p)return;DATE_KEYS.forEach(k=>{if(k in p){const nv=migVal(k,p[k]);if(nv!==p[k]){p[k]=nv;n++}}})});return n}

/* ---------- Registering user's GPS position on every create / final edit (audit fields, not user-editable) ---------- */
const UK={lat:'عرض کاربر',lon:'طول کاربر',acc:'دقت GPS کاربر (متر)',dist:'فاصله کاربر تا عارضه (متر)',t:'زمان ثبت موقعیت کاربر',k:'نوع ثبت',st:'وضعیت موقعیت کاربر',u:'ثبت‌کننده'};
const UKEYS=Object.values(UK);
function getFixNow(){return new Promise(res=>{
 if(myFix&&Date.now()-myFix.t<15000)return res(myFix);
 if(!navigator.geolocation||!window.isSecureContext)return res(null);
 navigator.geolocation.getCurrentPosition(p=>{myFix={lat:p.coords.latitude,lon:p.coords.longitude,acc:p.coords.accuracy,t:Date.now()};res(myFix)},()=>res(null),{enableHighAccuracy:true,timeout:15000,maximumAge:5000})})}
/* returns fix | {none:true} (user accepted to continue without GPS) | null (user cancelled the save) */
async function userFix(ask){
 const fresh=myFix&&Date.now()-myFix.t<15000;
 const shown=!fresh&&ask!==false;
 if(shown)toast('در حال دریافت موقعیت GPS شما برای ثبت ...',16000);
 const fx=await getFixNow();
 if(shown)$('toast').style.display='none';
 if(fx)return fx;
 if(ask===false)return{none:true};
 return await dlg('موقعیت GPS شما دریافت نشد و برای صحت‌سنجی لازم است.\nبدون موقعیت ادامه می‌دهید؟ (در داده «دریافت نشد» ثبت می‌شود)')?{none:true}:null}
function applyStamp(f,fx,kind){
 const p=f.properties=f.properties||{},pu=p[UK.u];
 UKEYS.forEach(k=>{delete p[k]});
 p[UK.k]=kind;p[UK.t]=greg();if(S.user)p[UK.u]=S.user;else if(pu)p[UK.u]=pu;
 if(fx&&!fx.none){
  p[UK.lat]=+fx.lat.toFixed(7);p[UK.lon]=+fx.lon.toFixed(7);p[UK.acc]=Math.round(fx.acc*10)/10;
  const d=userDist(fx,f.geometry);if(d!=null)p[UK.dist]=Math.round(d*10)/10;
  p[UK.st]='ثبت شد'}
 else p[UK.st]='دریافت نشد'}

/* ---------- Analysis result layers (count / identify): stored as layers so they can be exported from the Save menu ---------- */
const geoFa=g=>!g?'—':/Point/.test(g.type)?'نقطه':/Line/.test(g.type)?'خط':/Polygon/.test(g.type)?'چندضلعی':'ترکیبی';
function fLabel(f){const p=f.properties||{};
 for(const k of ['نام','name','Name','NAME','عنوان','title','Title','کد','code','id','ID']){const v=p[k];if(v!==undefined&&v!==null&&String(v).trim()!==''&&!isImg(v))return String(v).slice(0,60)}
 for(const k in p){if(UKEYS.includes(k)||/^(تاریخ|زمان)/.test(k))continue;const v=p[k];if(typeof v==='string'&&v.trim()&&v.length<=60&&!isImg(v))return v}
 return geoFa(f.geometry)}
function copyFeat(f,extra){const pr={},p=f.properties||{};
 for(const k in p){if(typeof p[k]==='string'&&(DATA_IMG.test(p[k])||p[k].startsWith('photo:')))continue;pr[k]=p[k]}
 Object.assign(pr,extra||{});return{type:'Feature',properties:pr,geometry:JSON.parse(JSON.stringify(f.geometry))}}
function mkResLayer(name,feats,ex){
 const L_=mkLayer(name,{type:'FeatureCollection',features:feats},false,Object.assign({id:++lid,color:'#e91e63',icon:'circle',on:false,res:true},ex||{}));
 saveL(L_);renderList();return L_}
function exportResult(L_){svSel.clear();svSel.add(L_.id);svSeen.add(L_.id);$('sSave').classList.remove('show');openSheet('sSave')}

/* ---------- Identify nearby features: point+radius | line+both-sides distance | polygon ---------- */
const idm={active:false,tool:'point',pts:[],phase:'draw',run:0,items:[],selectedItem:null,didIdentify:false,pr:null,r:100,mk:null,
 grp:L.layerGroup(),hl:L.layerGroup(),resL:null,resP:null};
const ID_HINT={point:'روی نقشه ضربه بزنید تا نقطه مرکز مشخص شود (یا «نقطه = موقعیت من»). شعاع را در کادر وارد و «شناسایی» را بزنید. نقطه قابل کشیدن است.',
 line:'رأس‌های خط را روی نقشه ضربه بزنید (حداقل ۲ رأس). عوارض تا فاصله واردشده از دو طرف خط شناسایی می‌شوند.',
 poly:'رأس‌های چندضلعی را ضربه بزنید (حداقل ۳ رأس). عوارض داخل یا برخورد‌کننده با چندضلعی (و حاشیه اختیاری) شناسایی می‌شوند.'};
const ID_LBL={point:'شعاع (متر):',line:'فاصله از دو طرف خط (متر):',poly:'حاشیه اضافی (متر؛ ۰ = بدون حاشیه):'};
function setId(on){
 idm.active=on;$('bI').classList.toggle('on',on);
 if(on){idm.grp.addTo(map);idm.hl.addTo(map);map.getContainer().style.cursor=idm.phase==='draw'?'crosshair':'';idTool(idm.tool,true)}
 else map.getContainer().style.cursor=''}
function idTool(t,keep){
 if(!keep){idm.tool=t;idReset();$('idR').value={point:100,line:50,poly:0}[t]}
 document.querySelectorAll('#idTool button').forEach(b=>b.classList.toggle('on',b.dataset.t===idm.tool));
 $('idRL').textContent=ID_LBL[idm.tool];$('idHint').textContent=ID_HINT[idm.tool];
 $('idMe').textContent=idm.tool==='point'?'نقطه = موقعیت من':'افزودن موقعیت من';idInfo()}
function idReset(){
 idm.run++;idm.pts=[];idm.phase='draw';idm.items=[];idm.selectedItem=null;idm.didIdentify=false;idm.resL=null;idm.resP=null;idm.pend=null;
 idm.grp.clearLayers();idm.hl.clearLayers();if(idm.mk){map.removeLayer(idm.mk);idm.mk=null}
 $('idRes').innerHTML='';$('idRun').disabled=false;
 if(idm.active)map.getContainer().style.cursor='crosshair';
 if($('cross'))$('cross').style.display=idm.active?'none':''}
function idRad(){const v=parseFloat(String($('idR').value).replace(',','.'));return isFinite(v)?v:NaN}
function idInfo(){
 if(idm.picking)idPkUpd();
 if(idm.phase!=='draw'){return}
 const P=idm.pts;let h='';
 if(idm.tool==='point')h=P[0]?`نقطه مرکز: <b dir="ltr">${P[0].lat.toFixed(6)}, ${P[0].lng.toFixed(6)}</b>`:'هنوز نقطه‌ای انتخاب نشده';
 else if(idm.tool==='line')h=`رأس‌ها: <b>${P.length}</b>`+(P.length>1?` | طول خط: <b>${fmtD(rLen(P))}</b>`:'');
 else h=`رأس‌ها: <b>${P.length}</b>`+(P.length>2?` | مساحت: <b>${(()=>{try{const a=turf.area(turf.polygon([P.map(p=>[p.lng,p.lat]).concat([[P[0].lng,P[0].lat]])]));return a>1e6?(a/1e6).toFixed(3)+' کیلومتر مربع':a.toFixed(0)+' متر مربع'}catch(e){return'—'}})()}</b>`:'');
 $('idSt').innerHTML=h}
function idDraw(skipMk){
 idm.grp.clearLayers();const P=idm.pts,r=idRad(),col='#e91e63';
 if(idm.tool==='point'){
  if(P[0]){
   if(isFinite(r)&&r>0)L.circle(P[0],{radius:r,color:col,weight:2,dashArray:'6 6',fillColor:col,fillOpacity:.1,interactive:false}).addTo(idm.grp);
   if(!idm.mk){idm.mk=L.marker(P[0],{draggable:true,icon:L.divIcon({className:'',html:'<div class="tgt"></div>',iconSize:[28,28],iconAnchor:[14,14]})}).addTo(map);
    idm.mk.on('drag',e=>{idm.pts[0]=e.target.getLatLng();idDraw(true)})}
   else if(!skipMk)idm.mk.setLatLng(P[0])}
  else if(idm.mk){map.removeLayer(idm.mk);idm.mk=null}}
 else{
  if(idm.tool==='line'&&P.length>1)L.polyline(P,{color:col,weight:3,dashArray:'6 6',interactive:false}).addTo(idm.grp);
  if(idm.tool==='poly'&&P.length>1)L.polygon(P,{color:col,weight:2,fillColor:col,fillOpacity:.1,dashArray:'6 6',interactive:false}).addTo(idm.grp);
  P.forEach(p=>L.circleMarker(p,{radius:5,color:'#fff',weight:2,fillColor:col,fillOpacity:1,interactive:false}).addTo(idm.grp))}
 idInfo()}
function idClick(ll){if(idm.phase!=='draw')return;if(idm.tool==='point')idm.pts=[ll];else idm.pts.push(ll);idDraw()}
$('idTool').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.t!==idm.tool)idTool(b.dataset.t)};
$('idR').oninput=()=>{if(idm.phase==='draw')idDraw()};
$('idUndo').onclick=()=>{if(idm.phase!=='draw')return toast('برای رسم جدید «پاک» را بزنید');idm.pts.pop();idDraw()};
$('idClr').onclick=()=>{idReset();idInfo()};
$('idMe').onclick=async()=>{
 if(idm.phase!=='draw')return toast('برای رسم جدید «پاک» را بزنید');
 if(!(myFix&&Date.now()-myFix.t<15000))toast('در حال دریافت موقعیت GPS ...',8000);
 const fx=await getFixNow();
 if(!fx)return toast('موقعیت GPS در دسترس نیست؛ GPS را روشن کنید یا روی نقشه ضربه بزنید',5000);
 const ll=L.latLng(fx.lat,fx.lon);idClick(ll);map.panTo(ll)};
$('idRun').onclick=()=>idRun();
async function idRun(){
 if(idm.phase!=='draw')return;
 const t=idm.tool,P=idm.pts,r=idRad();let srcG;
 if(t==='point'){if(!P.length)return toast('ابتدا نقطه را روی نقشه مشخص کنید');if(!(r>0))return toast('شعاع را (بزرگ‌تر از صفر، به متر) وارد کنید');srcG={type:'Point',coordinates:[P[0].lng,P[0].lat]}}
 else if(t==='line'){if(P.length<2)return toast('حداقل ۲ رأس لازم است');if(!(r>0))return toast('فاصله را (بزرگ‌تر از صفر، به متر) وارد کنید');srcG={type:'LineString',coordinates:P.map(p=>[p.lng,p.lat])}}
 else{if(P.length<3)return toast('حداقل ۳ رأس لازم است');if(!(r>=0))return toast('مقدار حاشیه نامعتبر است');const ring=P.map(p=>[p.lng,p.lat]);ring.push(ring[0]);srcG={type:'Polygon',coordinates:[ring]}}
 if(r>200000)return toast('حداکثر شعاع/فاصله ۲۰۰ کیلومتر است');
 if(!layers.some(l=>!l.res&&l.geo.features.length))return toast('هیچ لایه‌ای برای شناسایی بارگذاری نشده است');
 const my=++idm.run;idm.phase='result';idm.r=r;$('idRun').disabled=true;
 if(idm.mk&&idm.mk.dragging)idm.mk.dragging.disable();
 map.getContainer().style.cursor='';$('cross').style.display='none';
 const c=gCenter(srcG),pr=gProj(c[0],c[1]),A=gParts(srcG,pr),only=false,items=[];
 let n=0,tot=0;layers.forEach(L_=>{if(!L_.res&&(!only||L_.on))tot+=L_.geo.features.length});
 $('idRes').textContent='در حال جستجو ...';
 try{
  for(const L_ of layers){
   if(L_.res||(only&&!L_.on))continue;
   for(const f of L_.geo.features){
    if(f&&f.geometry){const g=gDist(A,gParts(f.geometry,pr),r);if(g.d<=r)items.push({L_,f,d:g.d,a:g.a,b:g.b})}
    if(++n%400===0){if(idm.run!==my)return;$('idRes').textContent=`در حال جستجو ... ${n} از ${tot}`;await new Promise(z=>setTimeout(z))}}}
 }catch(e){if(idm.run===my){idm.phase='draw';$('idRun').disabled=false;$('idRes').innerHTML='';toast('خطا در شناسایی: '+e.message,6000)}return}
 if(idm.run!==my)return;
 items.sort((x,y)=>x.d-y.d);idm.items=items;idm.selectedItem=null;idm.didIdentify=true;idm.pr=pr;
 let zone=null;
 try{
  if(t==='point')zone=circlePoly(c[0],c[1],r);
  else if(t==='line'||r>0)zone=turf.buffer({type:'Feature',properties:{},geometry:srcG},r,{units:'meters',steps:16}).geometry;
  else zone=srcG}catch(e){zone=null}
 idm.grp.clearLayers();
 const col='#e91e63';let zl=null;
 if(zone)zl=L.geoJSON(zone,{style:{color:col,weight:2,fillColor:col,fillOpacity:.1,dashArray:'6 6'},interactive:false}).addTo(idm.grp);
 if(t==='line')L.polyline(P,{color:col,weight:3,interactive:false}).addTo(idm.grp);
 if(t==='poly'&&r>0)L.polygon(P,{color:col,weight:2,fillOpacity:0,interactive:false}).addTo(idm.grp);
 try{const b=zl?zl.getBounds():L.latLngBounds(P);const sh=Math.min($('sId').offsetHeight+130,innerHeight*.6);map.fitBounds(b,{paddingTopLeft:[20,70],paddingBottomRight:[20,sh],maxZoom:19})}catch(e){}
 idRender(zone?false:true);
 idm.resL=null;idm.pend=null;
 idm.resP=idBuild(t,srcG,r,zone,items).then(pd=>{if(idm.run===my){idm.pend=pd}return pd}).catch(e=>{toast('ساخت جدول نتیجه ممکن نشد: '+e.message,5000);return null})}
async function idBuild(t,srcG,r,zone,items){
 const fx=await userFix(false),when=jalali(),tn={point:'نقطه و شعاع',line:'خط و فاصله دو طرف',poly:'چندضلعی'}[t],by={};
 items.forEach(it=>{by[it.L_.name]=(by[it.L_.name]||0)+1});
 const summary=Object.keys(by).map(k=>k+': '+by[k]).join(' | ');
 const zf={type:'Feature',properties:{'نوع':'محدوده شناسایی','روش شناسایی':tn,'شعاع/فاصله (متر)':r,'تعداد کل عوارض':items.length,'تفکیک لایه‌ها':summary||'—','تاریخ شمسی':when,'زمان':greg()},geometry:zone||srcG};
 applyStamp(zf,fx,'ایجاد');
 const feats=[zf];
 if(t!=='poly')feats.push({type:'Feature',properties:{'نوع':t==='point'?'نقطه مبدأ':'خط مبدأ','تاریخ شمسی':when},geometry:srcG});
 items.forEach(it=>{const ex={'لایه مبدأ':it.L_.name,'نوع عارضه':geoFa(it.f.geometry),'فاصله تا مبدأ (متر)':Math.round(it.d*10)/10},dir=compassFa(it.a,it.b);if(dir)ex['جهت از مبدأ']=dir;feats.push(copyFeat(it.f,ex))});
 return{name:'شناسایی '+tn+' '+when,feats}}
/* نتیجه‌ی شناسایی فقط پس از تأیید کاربر به لایه‌ها اضافه می‌شود */
function idShowTable(){
 const pd=idm.pend;if(!pd||idm.resL)return;
 atOpen({name:pd.name+' ('+pd.feats.length+' رکورد)',geo:{type:'FeatureCollection',features:pd.feats},lyr:null,preview:true,
  onCommit:()=>{idCommit();$('sTbl').classList.remove('show');openSheet('sId')},
  onReject:()=>{$('sTbl').classList.remove('show');openSheet('sId')}},'sId')}
function idCommit(){
 if(idm.resL){toast('این نتیجه قبلاً به لایه‌ها اضافه شده است');return idm.resL}
 const pd=idm.pend;if(!pd){toast('نتیجه‌ای برای افزودن وجود ندارد');return null}
 const L_=mkResLayer(pd.name,pd.feats);idm.resL=L_;
 toast('نتیجه به‌عنوان یک لایه به منوی «لایه‌ها» اضافه شد',4000);
 try{idRender(false)}catch(e){}
 return L_}
function idRender(noZone){
 const el=$('idRes'),items=idm.items,by=new Map();el.innerHTML='';
 items.forEach(it=>{if(!by.has(it.L_))by.set(it.L_,[]);by.get(it.L_).push(it)});
 const head=document.createElement('div');head.style.cssText='margin:8px 0 4px;font-size:14px';
 head.innerHTML=items.length?`<b style="font-size:16px">${items.length}</b> عارضه در <b>${by.size}</b> لایه پیدا شد <span style="color:#666;font-size:12px">(${{point:'شعاع',line:'فاصله دو طرف خط',poly:'حاشیه'}[idm.tool]}: ${fmtD(idm.r)})</span>`:'<b style="color:#a5281b">هیچ عارضه‌ای در این محدوده پیدا نشد</b>';
 el.appendChild(head);
 if(noZone){const w=document.createElement('div');w.style.cssText='font-size:12px;color:#a5281b';w.textContent='نمایش مرز محدوده ممکن نشد، ولی نتیجه محاسبه شده است.';el.appendChild(w)}
 const row=document.createElement('div');row.className='bgrid';
 const mk=(t,c,fn)=>{const b=document.createElement('button');b.className='btn '+c;b.textContent=t;b.onclick=fn;row.appendChild(b);return b};
 if(items.length)mk('🗺 نمایش همه','g',idAll);
 mk('حذف علامت‌ها','g',()=>{idm.hl.clearLayers();idm.selectedItem=null;el.querySelectorAll('.idrow.sel').forEach(x=>x.classList.remove('sel'))});
 mk('🗑 پاک / جدید','r',()=>{idReset();idInfo()});
 el.appendChild(row);
 const row2=document.createElement('div');row2.className='bgrid'+(idm.resL?' c2':'');
 const tb=document.createElement('button');tb.className='btn';tb.textContent='📋 نمایش جدول';
 tb.onclick=async()=>{await idm.resP;if(idm.pend){idm.resL?atOpen(idm.resL,'sId'):idShowTable()}else toast('جدول هنوز آماده نشد')};
 row2.appendChild(tb);
 if(!idm.resL){const ab=document.createElement('button');ab.className='btn';ab.textContent='➕ افزودن به لایه‌ها';
  ab.onclick=async()=>{await idm.resP;idCommit()};row2.appendChild(ab)}
 const eb=document.createElement('button');eb.className='btn g';eb.textContent='💾 خروجی';
 eb.onclick=async()=>{await idm.resP;const L_=idm.resL||idCommit();if(!L_)return;exportResult(L_)};
 row2.appendChild(eb);el.insertBefore(row2,row);
 const groups=[...by.entries()].sort((a,b)=>a[1][0].d-b[1][0].d),LIM=150;
 groups.forEach(([L_,arr],gi)=>{
  const d=document.createElement('details');d.className='idg';if(gi===0||groups.length<=3)d.open=true;
  const cnt={نقطه:0,خط:0,چندضلعی:0};arr.forEach(it=>{const k=geoFa(it.f.geometry);if(k in cnt)cnt[k]++});
  const s=document.createElement('summary');
  s.innerHTML=`${esc(L_.name)} — <b>${arr.length}</b> <span style="font-weight:400;color:#666;font-size:12px">(${Object.keys(cnt).filter(k=>cnt[k]).map(k=>k+' '+cnt[k]).join(' | ')})</span>`;
  d.appendChild(s);
  arr.slice(0,LIM).forEach(it=>{
   const b=document.createElement('button');b.className='idrow';
   const dir=compassFa(it.a,it.b),g={نقطه:'●',خط:'━',چندضلعی:'▭'}[geoFa(it.f.geometry)]||'•';
   b.innerHTML=`${g} <b>${esc(fLabel(it.f))}</b><br><small>${it.d<0.5?'داخل / روی محدوده مبدأ':'فاصله: '+fmtD(it.d)+(dir?' | سمت: '+dir:'')}</small>`;
   b.onclick=()=>{el.querySelectorAll('.idrow.sel').forEach(x=>x.classList.remove('sel'));b.classList.add('sel');idm.selectedItem=it;idSelect(it)};
   d.appendChild(b)});
  if(arr.length>LIM){const m=document.createElement('div');m.style.cssText='padding:6px 10px;font-size:12px;color:#666';m.textContent=`فقط ${LIM} مورد نزدیک‌تر نمایش داده شد؛ فهرست کامل در خروجی نتیجه موجود است.`;d.appendChild(m)}
  el.appendChild(d)});
 const nt=document.createElement('div');nt.style.cssText='font-size:11px;color:#666;margin-top:6px';
 nt.textContent=(idm.resL?'نتیجه به‌صورت یک لایه (خاموش) در «لایه‌ها» ثبت شد. ':'نتیجه هنوز لایه نشده است؛ پس از بررسی جدول، «افزودن به لایه‌ها» را بزنید. ')+'فاصله‌ها با تقریب مسطح محلی محاسبه می‌شوند (خطا کمتر از ۱٪ برای فاصله‌های معمول، دقت مختصات داده‌ها محدودکننده است).';
 el.appendChild(nt)}
const HLC='#ff1493',hlStyle={color:HLC,weight:6,opacity:.95,fillColor:HLC,fillOpacity:.3},hlPt=(f,ll)=>L.circleMarker(ll,{radius:13,color:HLC,weight:5,fillColor:'#fff',fillOpacity:.5});
function idSelect(it){
 idm.hl.clearLayers();
 const gl=L.geoJSON(it.f,{style:hlStyle,pointToLayer:hlPt}).addTo(idm.hl);
 let b=gl.getBounds();
 if(it.a&&it.b&&it.d>0.5){const pa=idm.pr.b(it.a),pb=idm.pr.b(it.b);
  L.polyline([[pa[1],pa[0]],[pb[1],pb[0]]],{color:HLC,weight:3,dashArray:'4 6',interactive:false}).addTo(idm.hl);
  b=b.extend([pa[1],pa[0]])}
 const sh=Math.min($('sId').offsetHeight+130,innerHeight*.6);
 try{map.fitBounds(b,{paddingTopLeft:[30,70],paddingBottomRight:[30,sh],maxZoom:19})}catch(e){}
 pulse(it.f,{color:HLC});
 setTimeout(()=>{if(it.L_.on)reopen(it.L_,it.f)},400)}
function idAll(){
 idm.hl.clearLayers();
 const fs=idm.items.slice(0,800).map(i=>i.f),gl=L.geoJSON({type:'FeatureCollection',features:fs},{style:hlStyle,pointToLayer:hlPt}).addTo(idm.hl);
 try{map.fitBounds(gl.getBounds(),{paddingTopLeft:[30,70],paddingBottomRight:[30,Math.min($('sId').offsetHeight+130,innerHeight*.6)],maxZoom:19})}catch(e){}
 if(idm.items.length>800)toast('فقط ۸۰۰ عارضه نزدیک‌تر روی نقشه علامت‌گذاری شد',4000)}
$('bI').onclick=()=>openSheet('sId');

/* ---------- Count: register result as exportable layer ---------- */
let cTok=0;
async function cRegister(poly,area,found,tot){
 const my=++cTok;
 try{
  const fx=await userFix(false),when=jalali();
  const zf={type:'Feature',properties:{'نوع':'محدوده شمارش','مساحت (متر مربع)':Math.round(area),'جمع کل نقاط':tot,'تفکیک لایه‌ها':found.map(x=>x.L_.name+': '+x.feats.length).join(' | ')||'—','تاریخ شمسی':when,'زمان':greg()},geometry:poly.geometry};
  applyStamp(zf,fx,'ایجاد');
  zf.properties['لایه مبدأ']='محدوده شمارش';
  const feats=[zf],used=new Set(),smap={'محدوده شمارش':'#e91e63'};
  const pal=['#1683c5','#16a34a','#f59e0b','#8e44ad','#00acc1','#e53935','#6d4c41','#546e7a'];
  found.forEach((x,i)=>{
   let col=/^#[0-9a-f]{6}$/i.test(x.L_.color||'')?x.L_.color.toLowerCase():pal[i%pal.length];
   if(used.has(col)||col==='#e91e63')col=pal[i%pal.length];used.add(col);
   smap[x.L_.name]=col;
   x.feats.forEach(f=>feats.push(copyFeat(f,{'لایه مبدأ':x.L_.name,'نوع عارضه':'نقطه'})))});
  /* آیکون سنجاقی رنگی؛ رنگ هر لایه‌ی مبدأ در منوی لایه‌ها (نمادگذاری) قابل تغییر است */
  const L_=mkResLayer('شمارش '+when,feats,{icon:'pin',sym:{field:'لایه مبدأ',map:smap,hide:{}}});
  if(my!==cTok)return;
  const row=document.createElement('div');row.className='row';
  const b=document.createElement('button');b.className='btn';b.textContent='خروجی / ذخیره نتیجه شمارش';b.onclick=()=>exportResult(L_);
  row.appendChild(b);$('cRes').appendChild(row);
  const n=document.createElement('div');n.style.cssText='font-size:11px;color:#666';n.textContent='نتیجه به‌صورت لایه (خاموش) ثبت شد و در بخش «نتایج تحلیل» منوی ذخیره موجود است.';$('cRes').appendChild(n)
 }catch(e){toast('ثبت نتیجه شمارش ناموفق: '+e.message,5000)}}

/* ---------- Export helpers: CSV ---------- */
function csvOf(sel){
 const cols=[],seen=new Set(),isP=v=>typeof v==='string'&&(DATA_IMG.test(v)||v.startsWith('photo:'));
 sel.forEach(L_=>L_.geo.features.forEach(f=>{const p=f.properties||{};for(const k in p)if(!seen.has(k)){seen.add(k);cols.push(k)}}));
 const q=v=>{v=v===null||v===undefined?'':typeof v==='object'?JSON.stringify(v):String(v);return /[",\r\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
 const hasW=sel.some(L_=>L_.geo.features.some(f=>f.geometry&&f.geometry.type!=='Point')),
  out=[['لایه','نوع هندسه','طول (مرکز)','عرض (مرکز)'].concat(hasW?['هندسه (WKT)']:[]).concat(cols).map(q).join(',')];
 sel.forEach(L_=>L_.geo.features.forEach(f=>{
  let c=null;try{c=featC(f)}catch(e){}
  const p=f.properties||{};
  out.push([L_.name,geoFa(f.geometry),c?c[0].toFixed(7):'',c?c[1].toFixed(7):''].concat(hasW?[wktOf(f.geometry)]:[]).concat(cols.map(k=>isP(p[k])?'[عکس]':p[k])).map(q).join(','))}));
 return '\ufeff'+out.join('\r\n')}
