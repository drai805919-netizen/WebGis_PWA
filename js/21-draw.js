/* ---------- Custom columns for markers / polygons ---------- */
const MK_RES=['نام','توضیحات','طول (متر)','مساحت (متر مربع)','محیط (متر)','تاریخ شمسی','زمان','عکس'];
const MK_LS='geonegar-mk-cols-v1';
function mkColsSave(){try{localStorage.setItem(MK_LS,JSON.stringify([...document.querySelectorAll('#mkCols .mkc')].map(r=>({n:r.querySelector('.n').value.trim(),t:r.querySelector('.t').value}))))}catch(e){}}
function mkColAdd(pre){
 const r=document.createElement('div');r.className='mkc';
 r.innerHTML='<div class="g2"><input class="n" type="text" placeholder="نام ستون" maxlength="40" style="direction:rtl"><input class="v" type="text" placeholder="مقدار" style="direction:rtl"></div><div class="g2"><select class="t"><option value="text">نوع: متن</option><option value="num">نوع: عدد</option></select><button type="button" class="btn r x" style="padding:8px">✕ حذف ستون</button></div>';
 if(pre){r.querySelector('.n').value=pre.n||'';r.querySelector('.t').value=pre.t==='num'?'num':'text'}
 r.querySelector('.n').oninput=r.querySelector('.t').onchange=mkColsSave;
 r.querySelector('.x').onclick=()=>{r.remove();mkColsSave()};
 $('mkCols').appendChild(r);mkColsSave();return r}
function mkColsClear(){document.querySelectorAll('#mkCols .mkc .v').forEach(i=>{i.value=''})}
/* returns {column:value} or null (error shown) */
function mkColsRead(){
 const out={},seen=new Set();
 for(const r of document.querySelectorAll('#mkCols .mkc')){
  const n=r.querySelector('.n').value.trim(),v=r.querySelector('.v').value.trim(),t=r.querySelector('.t').value;
  if(!n&&!v)continue;
  if(!n){toast('برای مقدار واردشده، نام ستون را بنویسید');return null}
  if(MK_RES.includes(n)||UKEYS.includes(n)){toast('نام ستون «'+n+'» رزرو است؛ نام دیگری بگذارید',5000);return null}
  if(seen.has(n)){toast('نام ستون «'+n+'» تکراری است',5000);return null}
  seen.add(n);
  if(t==='num'){
   if(v==='')out[n]=null;
   else if(isNum(v))out[n]=numOf(v);
   else{toast('مقدار ستون «'+n+'» باید عدد باشد',5000);return null}}
  else out[n]=v}
 return out}
$('mkColAdd').onclick=()=>mkColAdd();
(function(){let a=[];try{a=JSON.parse(localStorage.getItem(MK_LS)||'[]')}catch(e){}if(Array.isArray(a))a.slice(0,30).forEach(c=>{if(c&&typeof c==='object')mkColAdd(c)})})();

/* ---------- Polygon drawing (Leaflet: tap to add vertices, drag to adjust) ---------- */
let mkType='pt';try{if(localStorage.getItem('mk_type')==='pg')mkType='pg'}catch(e){}
const pg={pts:[],phase:'draw',grp:L.layerGroup(),shape:null,mks:[]};
const PG_HINT={pt:'نقطه را بکشید تا دقیق‌تر شود، یا جای دیگری از نقشه ضربه بزنید.',
 pg:'چندضلعی را با کشیدن انگشت روی نقشه رسم کنید (حداقل ۳ رأس). هر رأس با کشیدن جابه‌جا می‌شود.'};
function pgPoly(){const P=pg.pts;if(P.length<3)return null;const r=P.map(p=>[+p.lng.toFixed(7),+p.lat.toFixed(7)]);r.push(r[0].slice());return turf.polygon([r])}
function pgStats(){
 const f=pgPoly();if(!f)return null;
 let a=0,per=0;try{a=turf.area(f)}catch(e){}
 try{per=turf.length(turf.polygonToLine(f),{units:'meters'})}catch(e){const P=pg.pts;for(let i=0;i<P.length;i++)per+=P[i].distanceTo(P[(i+1)%P.length])}
 return{f,a,per}}
function pgInfo(){ /* آمار در پنل یکپارچه mkCount نمایش داده می‌شود */ }
function pgShape(){
 if(pg.shape){pg.grp.removeLayer(pg.shape);pg.shape=null}
 const P=pg.pts;
 if(P.length>2)pg.shape=L.polygon(P,{color:'#8e44ad',weight:3,fillColor:'#8e44ad',fillOpacity:.15,interactive:false});
 else if(P.length===2)pg.shape=L.polyline(P,{color:'#8e44ad',weight:3,dashArray:'6 6',interactive:false});
 if(pg.shape)pg.grp.addLayer(pg.shape);
 pgInfo()}
function pgMarkers(){
 pg.mks.forEach(m=>pg.grp.removeLayer(m));pg.mks=[];
 if(pg.phase!=='draw')return;
 pg.pts.forEach((ll,i)=>{
  const m=L.marker(ll,{draggable:true,icon:L.divIcon({className:'',html:'<div class="pgv"></div>',iconSize:[22,22],iconAnchor:[11,11]})});
  m.on('drag',e=>{pg.pts[i]=e.target.getLatLng();pgShape();mkUI()});
  m.on('dragend',()=>{if(mkPicking)mkPickDockUI()});
  pg.grp.addLayer(m);pg.mks.push(m)})}
function pgReset(){
 pg.pts=[];pg.phase='draw';pg.shape=null;pg.mks=[];pg.grp.clearLayers();
 try{map.removeLayer(pg.grp)}catch(e){}
 if(mkMode&&mkType==='pg')mkUI()}
function mkUI(){
 const type=mkType,form=pg.phase==='form';
 document.querySelectorAll('#mkType button').forEach(b=>b.classList.toggle('on',b.dataset.t===type));
 $('mkHint').textContent=form?
  (type==='pt'?'مکان انتخاب شد؛ مشخصات نقطه را وارد کنید.':type==='ln'?'خط کامل شد؛ نام و مشخصات آن را وارد کنید.':'چندضلعی کامل شد؛ نام و مشخصات آن را وارد کنید.'):
  (type==='pt'?'برای انتخاب مکان، دکمه «انتخاب روی نقشه» را بزنید؛ سپس نقشه را حرکت دهید و مکان را تأیید کنید.':
   type==='ln'?'دکمه «انتخاب از نقشه» را بزنید؛ سپس رأس‌های خط را با ضربه روی نقشه مشخص کنید (حداقل ۲ رأس) و «تأیید» را بزنید. رأس‌ها با کشیدن جابه‌جا می‌شوند.':
   'دکمه «انتخاب از نقشه» را بزنید؛ سپس رأس‌های چندضلعی را با ضربه روی نقشه مشخص کنید (حداقل ۳ رأس) و «تأیید» را بزنید. رأس‌ها با کشیدن جابه‌جا می‌شوند.');
 $('mkForm').hidden=!form;$('mkPickBar').hidden=form;
 $('mkPick').style.display='';$('mkPick').textContent=type==='pt'?'📍 انتخاب روی نقشه':'📍 انتخاب از نقشه';
  try{map.getContainer().style.cursor=(mkMode&&type!=='pt'&&mkPicking&&!(idm.active&&idm.phase==='draw'))?'crosshair':(idm.active&&idm.phase==='draw'?'crosshair':'')}catch(e){}
 $('mCenter').textContent=type==='pt'?'ثبت نقطه':type==='ln'?'ثبت خط':'ثبت چندضلعی';
 $('mMe').style.display=type==='pt'?'':'none';
 $('mInfo').style.display=type==='pt'?'':'none';
 if(type==='pt'&&form&&mkPoint){
  const u=UTM.fwd(mkPoint.lat,mkPoint.lng);
  $('mInfo').innerHTML=`طول: <b dir="ltr">${mkPoint.lng.toFixed(6)}</b> | عرض: <b dir="ltr">${mkPoint.lat.toFixed(6)}</b><br>UTM: <b dir="ltr">${u.E.toFixed(0)} / ${u.N.toFixed(0)}</b>`;
 }
 $('pgUndo').style.display=type==='pt'?'none':'';
 $('pgClr').style.display=type==='pt'?'none':'';
 $('pgDone').style.display=type==='pt'?'none':'';
 $('mkCount').textContent=type==='pt'?'':`رأس‌های انتخاب‌شده: ${type==='ln'?ln.pts.length:pg.pts.length}`+
  (type==='ln'&&ln.pts.length>=2?' | طول: '+fmtD(lnLength()):type==='pg'&&pg.pts.length>=3?' | مساحت: '+fmtD2(pgStats().a)+' | محیط: '+fmtD(pgStats().per):'');
 $('sMark').classList.toggle('mini',!form);
}
function fmtD2(a){return a>=1e6?(a/1e6).toFixed(3)+' کیلومتر مربع':a.toFixed(1)+' متر مربع'}
function mkTypeSet(t){
 if(mkPicking)mkPickStop();
 rmPend();mkPoint=null;pgReset();lnReset();
 mkType=t;try{localStorage.setItem('mk_type',t)}catch(e){}
 pg.phase='draw';mkUI();$('sMark').classList.add('show');
}
function lnLength(){
 let d=0;for(let i=1;i<ln.pts.length;i++)d+=turf.distance([ln.pts[i-1].lng,ln.pts[i-1].lat],[ln.pts[i].lng,ln.pts[i].lat],{units:'meters'});return d}
function lnDraw(){
 ln.grp.clearLayers();ln.mks=[];ln.shape=null;if(!map.hasLayer(ln.grp))ln.grp.addTo(map);
 if(ln.pts.length>1)ln.shape=L.polyline(ln.pts,{color:'#1683c5',weight:4,interactive:false}).addTo(ln.grp);
 /* رأس‌های خط با کشیدن جابه‌جا می‌شوند (مثل چندضلعی) */
 ln.pts.forEach((p,i)=>{
  const m=L.marker(p,{draggable:true,icon:L.divIcon({className:'',html:'<div class="pgv"></div>',iconSize:[26,26],iconAnchor:[13,13]})}).addTo(ln.grp);
  m.on('drag',e=>{ln.pts[i]=e.target.getLatLng();if(ln.shape)ln.shape.setLatLngs(ln.pts)});
  m.on('dragend',()=>{mkUI();if(mkPicking)mkPickDockUI()});
  ln.mks.push(m)});
}
function mkKeepVisible(P){setTimeout(()=>{if(!P.length||!$('sMark').classList.contains('show'))return;const top=$('sMark').getBoundingClientRect().top,pt=map.latLngToContainerPoint(P[P.length-1]);if(pt.y>top-40)map.panBy([0,pt.y-top+60])},60)}
function lnAdd(ll){ln.pts.push(ll);lnDraw();mkUI();mkKeepVisible(ln.pts)}
function mkUndo(){
 if(mkType==='pt')return;
 const P=mkType==='ln'?ln.pts:pg.pts,n=Math.min(FH.stack[mkType].pop()||1,P.length);
 P.splice(P.length-n,n);
 if(mkType==='ln')lnDraw();else{pgMarkers();pgShape()}
 mkUI()}
function mkClear(){FH.stack.ln=[];FH.stack.pg=[];if(mkType==='ln'){lnReset()}else if(mkType==='pg'){pg.pts=[];pgMarkers();pgShape()}mkUI()}
async function mkFinish(){
 if(mkType==='ln'){
  if(ln.pts.length<2)return toast('برای ثبت خط حداقل دو رأس لازم است');
 }else if(mkType==='pg'){
  if(pg.pts.length<3)return toast('برای ثبت چندضلعی حداقل سه رأس لازم است');
  const st=pgStats();try{const k=turf.kinks(st.f);if(k&&k.features&&k.features.length&&!await dlg('اضلاع چندضلعی همدیگر را قطع می‌کنند (خودبرخورد). با همین شکل ادامه می‌دهید؟')){pg.phase='draw';mkUI();return}}catch(e){}
 }
 pg.phase='form';if(mkType==='pg')pgMarkers();mkUI();$('sMark').classList.add('show');
}
function pgShow(){
 // در حالت ترسیم پیوسته، پنل ثبت نباید باز شود و نقشه نباید برای جا دادن پنل جابه‌جا شود.
 if(mkPicking)return;
 $('sMark').classList.add('show');
 setTimeout(()=>{const P=pg.pts;if(!P.length)return;const top=$('sMark').getBoundingClientRect().top,pt=map.latLngToContainerPoint(P[P.length-1]);if(pt.y>top-40)map.panBy([0,pt.y-top+60])},60)}
function pgClick(ll){
 if(pg.phase!=='draw')return;
 if(!map.hasLayer(pg.grp))pg.grp.addTo(map);
 pg.pts.push(ll);pgMarkers();pgShape();mkUI();pgShow()}
$('mkType').onclick=e=>{const b=e.target.closest('button');if(!b||b.dataset.t===mkType)return;mkTypeSet(b.dataset.t)};
$('pgUndo').onclick=mkUndo;
$('pgClr').onclick=mkClear;
$('pgDone').onclick=mkFinish;
$('mCancel').onclick=()=>{if(mkPicking)mkPickStop();mkPoint=null;setMk(false);$('sMark').classList.remove('show');$('sMark').classList.remove('mini')};
$('mMe').onclick=async()=>{
 toast('در حال دریافت موقعیت GPS ...',6000);
 const fx=await getFixNow();
 if(!fx)return toast('موقعیت GPS در دسترس نیست؛ GPS را روشن کنید یا روی نقشه ضربه بزنید',5000);
 mkPoint=L.latLng(fx.lat,fx.lon);map.panTo([fx.lat,fx.lon]);pg.phase='form';mkUI();$('sMark').classList.add('show')};
async function savePoly(){
 if(pg.pts.length<3)return toast('حداقل ۳ رأس لازم است');
 const name=$('mName').value.trim();
 if(!name)return toast('ابتدا نام چندضلعی را وارد کنید');
 const cx=mkColsRead();if(!cx)return;
 if(addBusy)return;addBusy=true;
 let fx;try{fx=await userFix(true)}finally{addBusy=false}
 if(!fx)return;
 const st=pgStats();let poly=st.f;try{poly=turf.rewind(poly,{reverse:false})}catch(e){}
 const props={'نام':name};const d=$('mDesc').value.trim();if(d)props['توضیحات']=d;
 props['مساحت (متر مربع)']=Math.round(st.a*100)/100;props['محیط (متر)']=Math.round(st.per*100)/100;
 Object.assign(props,cx);
 const j=jalali();if(j)props['تاریخ شمسی']=j;props['زمان']=greg();if(mPhoto)props['عکس']=await PH.put(mPhoto);
 const f={type:'Feature',properties:props,geometry:poly.geometry};
 applyStamp(f,fx,'ایجاد');
 let pl=layers.find(l=>l.user&&l.name==='چندضلعی‌های من');
 if(!pl){pl=mkLayer('چندضلعی‌های من',{type:'FeatureCollection',features:[]},true);pl.color='#8e44ad';mkDefLab(pl)}
 if(!pl.on){pl.on=true;pl.lyr.addTo(map)}
 pl.geo.features.push(f);rebuild(pl);
 $('mName').value='';$('mDesc').value='';mkColsClear();clearPhoto();
 setMk(false);$('sMark').classList.remove('show');
 toast('«'+name+'» در لایه‌ی «چندضلعی‌های من» ثبت شد',5000)}

/* ---------- ترسیم آزاد با انگشت/ماوس (خط و چندضلعی) ---------- */
const FH={moveMode:false,cur:null,tmp:null,ptrs:new Set(),stack:{ln:[],pg:[]}};
function fhOn(){return false} /* ترسیم آزاد حذف شد؛ مثل «شناسایی»، رأس‌ها با ضربه روی نقشه ثبت می‌شوند */
function fhApply(){
 const on=fhOn(),c=map.getContainer();
 if(on){map.dragging.disable();map.doubleClickZoom.disable()}
 else{map.dragging.enable();map.doubleClickZoom.enable()}
 c.classList.toggle('fh-on',on);
 c.style.touchAction=on?'none':'';
}
function fhTmpClear(){if(FH.tmp){try{map.removeLayer(FH.tmp)}catch(e){}FH.tmp=null}}
function fhEnd(){FH.cur=null;fhTmpClear()}
function fhLL(e){return map.containerPointToLatLng(map.mouseEventToContainerPoint(e))}
function fhPreview(){
 fhTmpClear();const c=FH.cur;if(!c)return;
 const base=mkType==='ln'?ln.pts:pg.pts,all=base.concat(c.ll);
 if(all.length<2)return;
 FH.tmp=(mkType==='pg'&&all.length>2?L.polygon(all,{color:'#8e44ad',weight:3,fillColor:'#8e44ad',fillOpacity:.15,dashArray:'6 6',interactive:false})
  :L.polyline(all,{color:mkType==='ln'?'#1683c5':'#8e44ad',weight:4,dashArray:'6 6',interactive:false})).addTo(map)}
function fhCommit(){
 const c=FH.cur;fhEnd();if(!c||!c.ll.length)return;
 let add;
 if(c.ll.length<3||c.len<12)add=[c.ll[0]];             /* ضربه‌ی ساده = یک رأس */
 else{
  const P=c.ll.map(ll=>map.latLngToContainerPoint(ll));
  let tol=4,S=L.LineUtil.simplify(P,tol);
  while(S.length>250&&tol<64){tol*=1.6;S=L.LineUtil.simplify(P,tol)}
  add=S.map(q=>map.containerPointToLatLng(q))}
 const base=mkType==='ln'?ln.pts:pg.pts;
 if(base.length&&add.length>1){const a=map.latLngToContainerPoint(base[base.length-1]),b=map.latLngToContainerPoint(add[0]);if(a.distanceTo(b)<3)add=add.slice(1)}
 if(!add.length)return;
 FH.stack[mkType].push(add.length);
 if(mkType==='ln'){ln.pts.push(...add);lnDraw()}
 else{if(!map.hasLayer(pg.grp))pg.grp.addTo(map);pg.pts.push(...add);pgMarkers();pgShape()}
 mkUI();mkPickDockUI()}
mkUI();

/* ---------- Ruler ---------- */
let ruler=false,rp=[];
const rLine=L.polyline([],{color:'#e67e22',weight:3}),rPts=L.layerGroup();
function fmtD(m){return m<1000?m.toFixed(1)+' متر':(m/1000).toFixed(3)+' کیلومتر'}
function rLen(p){let t=0;for(let i=1;i<p.length;i++)t+=turf.distance([p[i-1].lng,p[i-1].lat],[p[i].lng,p[i].lat],{units:'meters'});return t}
function setRuler(on){ruler=on;$('bR').classList.toggle('on',on);if(on){rLine.addTo(map);rPts.addTo(map);toast('روی نقشه ضربه بزنید تا نقطه ثبت شود',4000)}rUpd()}
function rUpd(){
 rLine.setLatLngs(rp);let h;
 if(!rp.length)h='روی نقشه ضربه بزنید تا نقطه اول ثبت شود. نقاط با کشیدن جابه‌جا می‌شوند.';
 else if(rp.length===1)h='نقطه ۱ ثبت شد. نقطه بعدی را ضربه بزنید.';
 else h=`نقاط: <b>${rp.length}</b> | آخرین پاره: <b>${fmtD(rLen(rp.slice(-2)))}</b><br>طول کل: <b style="font-size:17px">${fmtD(rLen(rp))}</b>`;
 $('rInfo').innerHTML=h}
function rDraw(){rPts.clearLayers();rp.forEach((p,i)=>{
 const m=L.marker(p,{draggable:true,icon:L.divIcon({className:'',html:'<div class="rv">'+(i+1)+'</div>',iconSize:[22,22],iconAnchor:[11,11]})}).addTo(rPts);
 m.on('drag',e=>{rp[i]=e.target.getLatLng();rUpd()})});rUpd()}
$('rMe').onclick=()=>{if(!myPos)return toast('ابتدا «موقعیت من» را فعال کنید');rp.push(L.latLng(myPos[0],myPos[1]));rDraw()};
$('rUndo').onclick=()=>{rp.pop();rDraw()};
$('rClr').onclick=()=>{rp=[];rDraw()};
$('rSave').onclick=async()=>{
 if(rp.length<2)return toast('حداقل دو نقطه لازم است');
 const fx=await userFix(true);if(!fx||rp.length<2)return;
 const len=rLen(rp);
 const geo={type:'FeatureCollection',features:[{type:'Feature',properties:{'نام':'اندازه‌گیری','طول (متر)':Math.round(len*100)/100,'تاریخ شمسی':jalali(),'زمان':greg()},geometry:{type:'LineString',coordinates:rp.map(p=>[+p.lng.toFixed(7),+p.lat.toFixed(7)])}}]};
 applyStamp(geo.features[0],fx,'ایجاد');
 addLayer('اندازه‌گیری '+fmtD(len),geo);rp=[];rDraw()};
