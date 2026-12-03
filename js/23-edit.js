/* ---------- Edit: draw/extend lines, Snap, point on line ---------- */
let ed={active:false,mode:null,pts:[],sn:[],front:false,src:null,inPlace:false,sel:null,pp:null};
const edLine=L.polyline([],{color:'#e67e22',weight:4}),edG=L.layerGroup(),edPrev=L.layerGroup(),bbc=new WeakMap();
function setEd(on){ed.active=on;$('bE').classList.toggle('on',on);if(on){if(!ed.mode)ed.mode='attr';edLine.addTo(map);edG.addTo(map);edPrev.addTo(map);toast(ed.mode==='attr'?'روی هر عارضه از لایه‌ها ضربه بزنید تا مشخصات آن نمایش داده و قابل ویرایش شود':'روی نقشه ضربه بزنید',3500)}else if(ed.mode==='move'){clearMv();ed.mode='attr'}edInfo()}
function skipF(){return ed.src&&ed.inPlace?ed.src.f:null}
const snCls=v=>v==='l'?' sl':v?' sn':'';
function snapParts(g,o){if(!g)return o;const t=g.type;
 if(t==='LineString')o.push(g.coordinates);else if(t==='MultiLineString')g.coordinates.forEach(c=>o.push(c));
 else if(t==='Polygon')g.coordinates.forEach(c=>o.push(c));else if(t==='MultiPolygon')g.coordinates.forEach(pl=>pl.forEach(c=>o.push(c)));
 else if(t==='GeometryCollection')g.geometries.forEach(x=>snapParts(x,o));return o}
/* snap in screen space: same geometry the user sees (straight segment between projected vertices) */
function snapAt(ll,skip,px){
 px=px||28;const vt=Math.min(18,px),z=map.getZoom(),p=map.project(ll,z);
 const a=map.unproject(p.subtract([px,px]),z),b=map.unproject(p.add([px,px]),z);
 const lo=Math.min(a.lng,b.lng),hi=Math.max(a.lng,b.lng),la=Math.min(a.lat,b.lat),ha=Math.max(a.lat,b.lat);
 let bv=null,bs=null;
 layers.forEach(L_=>{if(!L_.on)return;L_.geo.features.forEach(f=>{
  if(!f.geometry||f===skip)return;
  snapParts(f.geometry,[]).forEach(c=>{
   let bb=bbc.get(c);
   if(!bb){bb=[1e9,1e9,-1e9,-1e9];c.forEach(v=>{if(v[0]<bb[0])bb[0]=v[0];if(v[1]<bb[1])bb[1]=v[1];if(v[0]>bb[2])bb[2]=v[0];if(v[1]>bb[3])bb[3]=v[1]});bbc.set(c,bb)}
   if(bb[2]<lo||bb[0]>hi||bb[3]<la||bb[1]>ha)return;
   let q0=null;
   for(let i=0;i<c.length;i++){
    const q=map.project(L.latLng(c[i][1],c[i][0]),z),dv=p.distanceTo(q);
    if(dv<=vt&&(!bv||dv<bv.d))bv={d:dv,c,f,L_,i,coord:[c[i][0],c[i][1]]};
    if(q0){const cp=L.LineUtil.closestPointOnSegment(p,q0,q),ds=p.distanceTo(cp);
     if(ds<=px&&(!bs||ds<bs.d)){const u=map.unproject(cp,z);bs={d:ds,c,f,L_,i:i-1,coord:[u.lng,u.lat]}}}
    q0=q}})})});
 const best=bv?Object.assign(bv,{type:'vertex'}):bs?Object.assign(bs,{type:'line'}):null;
 if(!best)return null;
 let loc=0;for(let k=1;k<=best.i;k++)loc+=hav(best.c[k-1][0],best.c[k-1][1],best.c[k][0],best.c[k][1]);
 if(best.type==='line')loc+=hav(best.c[best.i][0],best.c[best.i][1],best.coord[0],best.coord[1]);
 best.loc=loc;best.latlng=L.latLng(best.coord[1],best.coord[0]);return best}
function flashLine(s){
 const l=L.polyline(s.c.map(v=>[v[1],v[0]]),{color:'#f1c40f',weight:8,opacity:.85,interactive:false}).addTo(map);
 setTimeout(()=>map.removeLayer(l),1600)}
function setSnCls(m,s){const el=m.getElement(),ev=el&&el.querySelector('.ev');if(ev){ev.classList.remove('sn','sl');if(s)ev.classList.add(s.type==='vertex'?'sn':'sl')}}
let lastDrag=0;
function edDraw(){
 edLine.setLatLngs(ed.pts);edG.clearLayers();
 const b=map.getBounds().pad(.3);let n=0;
 ed.pts.forEach((p,i)=>{
  if(!b.contains(p)||n++>400)return;
  const end=(i===0||i===ed.pts.length-1)?' end':'';
  const m=L.marker(p,{draggable:true,icon:L.divIcon({className:'',html:`<div class="evw"><div class="ev${end}${snCls(ed.sn[i])}${ed.sel===i?' sel':''}"></div></div>`,iconSize:[28,28],iconAnchor:[14,14]})}).addTo(edG);
  m.on('drag',e=>{ed.pts[i]=e.target.getLatLng();edLine.setLatLngs(ed.pts);
   const t=Date.now();if($('eSnap').checked&&t-lastDrag>60){lastDrag=t;setSnCls(e.target,snapAt(ed.pts[i],skipF()))}
   edInfo()});
  m.on('dragend',e=>{let ll=e.target.getLatLng(),sn=false;
   if($('eSnap').checked){const s=snapAt(ll,skipF());if(s){ll=s.latlng;sn=s.type==='vertex'?'v':'l';flashLine(s);toast(s.type==='vertex'?'به رأس خط «'+esc(s.L_.name)+'» چسبید':'به خط «'+esc(s.L_.name)+'» چسبید',1500)}}
   ed.pts[i]=ll;ed.sn[i]=sn;edDraw();edInfo()});
  m.on('click',()=>{ed.sel=ed.sel===i?null:i;edDraw();edInfo()});
  if(i<ed.pts.length-1){const q=ed.pts[i+1],mid=L.latLng((p.lat+q.lat)/2,(p.lng+q.lng)/2);
   L.marker(mid,{icon:L.divIcon({className:'',html:'<div class="emw"><div class="em"></div></div>',iconSize:[24,24],iconAnchor:[12,12]})})
    .on('click',()=>{ed.pts.splice(i+1,0,mid);ed.sn.splice(i+1,0,false);ed.sel=i+1;edDraw();edInfo()}).addTo(edG)}})}
function edInfo(){
 $('eAttr').className='btn'+(ed.mode==='attr'?'':' g');$('eNew').className='btn'+(ed.mode==='line'?'':' g');$('ePt').className='btn'+(ed.mode==='point'?'':' g');
 $('eDelV').style.display=ed.sel!=null?'':'none';$('eEnd').textContent='افزودن در: '+(ed.front?'ابتدا':'انتها');
 const stt=v=>v==='l'?'<b style="color:#8e44ad">روی خط</b>':v?'<b style="color:#27ae60">روی رأس</b>':'<b style="color:#e67e22">آزاد</b>';
 let h;
 if(ed.mode==='line')h=`رأس‌ها: <b>${ed.pts.length}</b>`+(ed.pts.length>1?` | طول: <b>${fmtD(rLen(ed.pts))}</b>`:'')
  +(ed.pts.length?`<br>ابتدا: ${stt(ed.sn[0])} | انتها: ${stt(ed.sn[ed.pts.length-1])}`:'')
  +(ed.src?`<br>منبع: ${esc(ed.src.L_.name)} ${ed.inPlace?'(ویرایش در همین لایه)':'(کپی در «ویرایش‌ها»)'}`:'')
  +'<br><span style="color:#666">ضربه = رأس جدید | کشیدن رأس = جابه‌جایی (رنگ زنده تغییر می‌کند) | نقطه سفید = افزودن رأس<br><span style="color:#e67e22">●</span> آزاد <span style="color:#27ae60">●</span> چسبیده به رأس <span style="color:#8e44ad">●</span> چسبیده به خط</span>';
 else if(ed.mode==='point')h=ed.pp?`<span style="color:#27ae60"><b>✔ ${ed.pp.type==='vertex'?'روی رأس':'روی خط'}</b></span> «${esc(ed.pp.L_.name)}» | فاصله از ابتدا: <b>${fmtD(ed.pp.loc)}</b><br>طول: <b dir="ltr">${ed.pp.latlng.lng.toFixed(6)}</b> | عرض: <b dir="ltr">${ed.pp.latlng.lat.toFixed(6)}</b><br><span style="color:#666">می‌توانید نقطه را بکشید؛ سبز = روی خط، نارنجی = خارج از خط</span>`:'نزدیک یک خط ضربه بزنید تا نقطه روی آن بنشیند (سبز = موفق، نارنجی = نزدیک هیچ خطی نیست).';
 else if(ed.mode==='move')h='نقطه را بکشید (اگر Snap روشن باشد روی خط می‌چسبد) و «ثبت» را بزنید.';
 else h='<b>حالت ویرایش اطلاعات:</b> روی هر عارضه (نقطه، خط یا چندضلعی) از هر لایه ضربه بزنید؛ مشخصات آن نمایش داده می‌شود و قابل ویرایش است.<br><span style="color:#666">تغییر شکل: خط ← «ویرایش شکل خط»، نقطه ← «جابه‌جایی نقطه». خط جدید و نقطه روی خط با دکمه‌های بالا.</span>';
 $('eInfo').innerHTML=h}
function addVertex(ll){
 let sn=false;
 if($('eSnap').checked){const s=snapAt(ll,skipF());if(s){ll=s.latlng;sn=s.type==='vertex'?'v':'l';flashLine(s);toast(s.type==='vertex'?'به رأس خط «'+esc(s.L_.name)+'» چسبید':'به خط «'+esc(s.L_.name)+'» چسبید',1500)}}
 if(ed.front){ed.pts.unshift(ll);ed.sn.unshift(sn)}else{ed.pts.push(ll);ed.sn.push(sn)}
 ed.sel=null;edDraw();edInfo()}
function clearPP(){ed.pp=null;edPrev.clearLayers()}
const ppIcon=c=>L.divIcon({className:'',html:`<div class="tgt ${c}"></div>`,iconSize:[28,28],iconAnchor:[14,14]});
function putPP(ll){
 const s=snapAt(ll,null,36);
 edPrev.clearLayers();
 if(!s){
  ed.pp=null;edInfo();
  const m=L.marker(ll,{draggable:true,icon:ppIcon('no')}).addTo(edPrev);ppWire(m);
  return toast('نزدیک هیچ خطی نیست (نقطه نارنجی). نقطه را به سمت خط بکشید یا نزدیک‌تر ضربه بزنید.',4000)}
 ed.pp=s;flashLine(s);
 const m=L.marker(s.latlng,{draggable:true,icon:ppIcon('ok')}).addTo(edPrev);ppWire(m);edInfo()}
function ppWire(m){
 const set=ok=>{const el=m.getElement(),t=el&&el.querySelector('.tgt');if(t){t.classList.toggle('ok',ok);t.classList.toggle('no',!ok)}};
 m.on('drag',e=>{const t=Date.now();if(t-lastDrag>60){lastDrag=t;set(!!snapAt(e.target.getLatLng(),null,36))}});
 m.on('dragend',e=>{const s=snapAt(e.target.getLatLng(),null,36);
  if(s){ed.pp=s;e.target.setLatLng(s.latlng);set(true);flashLine(s)}
  else{ed.pp=null;set(false);toast('نزدیک هیچ خطی نیست (نقطه نارنجی)',2500)}
  edInfo()})}
function clearMv(){if(ed.mvM){try{edPrev.removeLayer(ed.mvM)}catch(e){}}ed.mvM=null;ed.mv=null}
function startMove(L_,f){
 map.closePopup();clearMv();clearPP();
 const c=f.geometry.coordinates,m=L.marker([c[1],c[0]],{draggable:true,icon:ppIcon('ok')}).addTo(edPrev);
 ed.mv={L_,f};ed.mvM=m;ed.mode='move';edInfo();toast('نقطه را بکشید، سپس «ثبت» را بزنید',4000);
 m.on('dragend',e=>{if($('eSnap').checked){const s=snapAt(e.target.getLatLng(),null,36);if(s){e.target.setLatLng(s.latlng);flashLine(s)}}})}
function attrExtras(d,L_,f){
 const mk=(t,c,fn)=>{const b=document.createElement('button');b.className='btn '+c;b.textContent=t;b.style.cssText='margin:8px 4px 0 0';b.onclick=fn;d.appendChild(b)};
 const t=f.geometry&&f.geometry.type;
 if(t==='LineString')mk('ویرایش شکل خط','',()=>{map.closePopup();startEdit(L_,f)});
 if(t==='Point'){
  mk('جابه‌جایی نقطه','',()=>startMove(L_,f));
  const pc=document.createElement('input'),pg=document.createElement('input');
  pc.type=pg.type='file';pc.accept=pg.accept='image/*';pc.setAttribute('capture','environment');pc.hidden=pg.hidden=true;d.appendChild(pc);d.appendChild(pg);
  const save=async d2=>{const fx=await userFix(true);if(!fx)return;f.properties=f.properties||{};f.properties['عکس']=await PH.put(d2);applyStamp(f,fx,'ویرایش');rebuild(L_);reopen(L_,f);toast('عکس ذخیره شد')};
  const onF=async i=>{if(!i.files[0])return;try{await save(await photoData(i.files[0]))}catch(e){toast(e.message)}finally{i.value=''}};
  pc.onchange=()=>onF(pc);pg.onchange=()=>onF(pg);
  mk('📷 عکس','g',()=>shootPhoto(save,pc));mk('🖼 گالری','g',()=>pg.click())}
 mk('حذف عارضه','r',async()=>{if(!await dlg('این عارضه از لایه «'+L_.name+'» حذف شود؟'))return;L_.geo.features=L_.geo.features.filter(k=>k!==f);rebuild(L_);map.closePopup();toast('عارضه حذف شد')})}
/* ---------- Node creation / group snapping (mercator-exact) ---------- */
const MP=L.Projection.SphericalMercator,pjc=new WeakMap();
function pjOf(c){let r=pjc.get(c);if(!r||r.n!==c.length){const xs=new Float64Array(c.length),ys=new Float64Array(c.length);c.forEach((v,i)=>{const q=MP.project(L.latLng(v[1],v[0]));xs[i]=q.x;ys[i]=q.y});r={n:c.length,xs,ys};pjc.set(c,r)}return r}
function nearestSeg(c,qx,qy){
 const{xs,ys}=pjOf(c);let best=null;
 for(let i=0;i<c.length-1;i++){const dx=xs[i+1]-xs[i],dy=ys[i+1]-ys[i],l2=dx*dx+dy*dy;let t=l2?((qx-xs[i])*dx+(qy-ys[i])*dy)/l2:0;t=t<0?0:t>1?1:t;
  const x=xs[i]+dx*t,y=ys[i]+dy*t,d=Math.hypot(qx-x,qy-y);if(!best||d<best.d)best={d,i,t,x,y}}
 return best}
function bboxOf(c){let bb=bbc.get(c);if(!bb){bb=[1e9,1e9,-1e9,-1e9];c.forEach(v=>{if(v[0]<bb[0])bb[0]=v[0];if(v[1]<bb[1])bb[1]=v[1];if(v[0]>bb[2])bb[2]=v[0];if(v[1]>bb[3])bb[3]=v[1]});bbc.set(c,bb)}return bb}
/* nearest point of part c to (lng,lat) within tolM real meters; null if farther */
function nearPart(c,lng,lat,tolM){
 if(c.length<2)return null;
 const sc=Math.max(.05,Math.cos(lat*Math.PI/180)),m=tolM/111000*1.5+1e-6,ml=m/sc,bb=bboxOf(c);
 if(lng<bb[0]-ml||lng>bb[2]+ml||lat<bb[1]-m||lat>bb[3]+m)return null;
 const q=MP.project(L.latLng(lat,lng)),b=nearestSeg(c,q.x,q.y);
 if(!b||b.d*sc>tolM)return null;
 const{xs,ys}=pjOf(c),k=b.t<.5?b.i:b.i+1,u=MP.unproject(L.point(b.x,b.y));
 b.k=k;b.vd=Math.hypot(xs[k]-b.x,ys[k]-b.y)*sc;b.d=b.d*sc;b.ll=[+u.lng.toFixed(7),+u.lat.toFixed(7)];return b}
/* insert ll as a real vertex of c unless a vertex already exists there */
function ensureNode(c,ll){
 const q=MP.project(L.latLng(ll[1],ll[0])),sc=Math.max(.05,Math.cos(ll[1]*Math.PI/180)),b=nearestSeg(c,q.x,q.y);
 if(!b)return false;const{xs,ys}=pjOf(c);
 for(const k of [b.i,b.i+1])if(Math.hypot(xs[k]-q.x,ys[k]-q.y)*sc<=0.03)return false;
 c.splice(b.i+1,0,[ll[0],ll[1]]);return true}
/* make each vertex of a new line an exact shared node with any visible line it lies on (<= tolM) */
function joinLineVertices(co,skip,tolM){
 let nodes=0,moved=0;const touched=new Set(),touchedF=new Set();
 co.forEach(v=>{let best=null;
  layers.forEach(L_=>{if(!L_.on)return;L_.geo.features.forEach(f=>{if(!f.geometry||f===skip)return;
   snapParts(f.geometry,[]).forEach(c=>{const b=nearPart(c,v[0],v[1],tolM);if(b&&(!best||b.d<best.b.d))best={b,c,L_,f}})})});
  if(!best)return;
  const{b,c,L_,f}=best;
  if(b.vd<=0.10){const t=c[b.k];if(v[0]!==t[0]||v[1]!==t[1]){v[0]=t[0];v[1]=t[1];moved++}}
  else{if(v[0]!==b.ll[0]||v[1]!==b.ll[1]){v[0]=b.ll[0];v[1]=b.ll[1];moved++}
   if(ensureNode(c,b.ll)){nodes++;touched.add(L_);touchedF.add(f)}}});
 return{nodes,moved,touched,touchedF}}
/* ---- group snap: points -> line layer ---- */
let snPlan=null;const snPrev=L.layerGroup(),snOwner=new WeakMap();
function snapInit(){
 const pl=layers.filter(l=>l.geo.features.some(f=>f.geometry&&f.geometry.type==='Point')),
  ln=layers.filter(l=>l.geo.features.some(f=>f.geometry&&/Line|Polygon/.test(f.geometry.type)));
 $('snPt').innerHTML=pl.map(l=>`<option value="${l.id}">نقطه‌ها: ${esc(l.name)}</option>`).join('')||'<option value="">لایه نقطه‌ای وجود ندارد</option>';
 $('snLn').innerHTML=ln.map(l=>`<option value="${l.id}">خط/مرز: ${esc(l.name)}</option>`).join('')||'<option value="">لایه خطی وجود ندارد</option>';
 snPlan=null;snPrev.clearLayers();$('snApply').disabled=true;$('snInfo').textContent='دو لایه را انتخاب و «بررسی» را بزنید.';$('snTol').value=S.fxPt}
$('eFix').onclick=()=>openSheet('sSnap','sEdit');
$('snRun').onclick=async()=>{
 const P=layers.find(l=>String(l.id)===$('snPt').value),Ln=layers.find(l=>String(l.id)===$('snLn').value);
 if(!P||!Ln)return toast('یک لایه نقطه‌ای و یک لایه خطی انتخاب کنید');
 const tol=Math.max(.05,Math.min(50,+$('snTol').value||2)),parts=[];
 Ln.geo.features.forEach(f=>{const n0=parts.length;snapParts(f.geometry,parts);for(let i=n0;i<parts.length;i++)snOwner.set(parts[i],f)});
 const plan=[];let on=0,far=0,skipped=0,n=0,mx=0;const fs=P.geo.features;
 $('snRun').disabled=true;$('snApply').disabled=true;snPrev.clearLayers();snPrev.addTo(map);
 for(const f of fs){
  if(!f.geometry||f.geometry.type!=='Point'){skipped++;continue}
  const x=f.geometry.coordinates[0],y=f.geometry.coordinates[1];let best=null;
  for(const c of parts){const b=nearPart(c,x,y,tol);if(b&&(!best||b.d<best.b.d))best={b,c}}
  if(!best)far++;
  else if(best.b.d<=0.05){on++;plan.push({f,c:best.c,move:false,d:best.b.d})}
  else{plan.push({f,c:best.c,move:true,ll:best.b.ll,d:best.b.d});mx=Math.max(mx,best.b.d);
   if(snPrev.getLayers().length<1500)snPrev.addLayer(L.polyline([[y,x],[best.b.ll[1],best.b.ll[0]]],{color:'#e67e22',weight:4,interactive:false}))}
  if(++n%150===0){$('snInfo').textContent=`در حال بررسی ${n}/${fs.length} ...`;await new Promise(r=>setTimeout(r))}}
 const mv=plan.filter(x=>x.move).length;
 snPlan={P,Ln,plan};$('snRun').disabled=false;$('snApply').disabled=!plan.length;
 $('snInfo').innerHTML=`${fs.length} نقطه بررسی شد (فاصله مجاز ${tol} متر)<br>✔ از قبل روی خط (≤۵ سانتی‌متر): <b>${on}</b><br><span style="color:#e67e22">●</span> نزدیک و قابل چسباندن: <b>${mv}</b>${mv?` (بیشترین جابه‌جایی ${mx.toFixed(2)} متر)`:''}<br>✖ دورتر از مجاز (دست نمی‌خورد): <b>${far}</b>${skipped?`<br>رد شده (غیر Point): ${skipped}`:''}<br><span style="color:#666;font-size:12px">خطوط نارنجی روی نقشه، جابه‌جایی پیشنهادی را نشان می‌دهند.</span>`;
 try{const b=snPrev.getLayers().length?L.featureGroup(snPrev.getLayers()).getBounds():null;if(b&&b.isValid())map.fitBounds(b,{paddingTopLeft:[30,70],paddingBottomRight:[30,Math.round(innerHeight*.5)]})}catch(e){}};
$('snApply').onclick=async()=>{
 if(!snPlan)return;const{P,Ln,plan}=snPlan,node=$('snNode').checked,mv=plan.filter(x=>x.move).length;
 if(!await dlg(`${mv} نقطه روی لایه «${P.name}» به خط چسبانده می‌شود${node?' و در خط «'+Ln.name+'» رأس (Node) ایجاد می‌شود':''}. مختصات اصلی تغییر می‌کند (پیشنهاد: ابتدا پشتیبان بگیرید). ادامه؟`))return;
 const fx=await userFix(true);if(!fx)return;
 let moved=0,nodes=0;
 plan.forEach(x=>{
  if(x.move){x.f.geometry.coordinates=[x.ll[0],x.ll[1]];x.f.properties=x.f.properties||{};x.f.properties['فاصله قبل از چسباندن (متر)']=Math.round(x.d*1000)/1000;applyStamp(x.f,fx,'ویرایش');moved++}
  if(node){const g=x.f.geometry.coordinates;if(ensureNode(x.c,[+(+g[0]).toFixed(7),+(+g[1]).toFixed(7)])){nodes++;const ow=snOwner.get(x.c);if(ow)applyStamp(ow,fx,'ویرایش')}}});
 if(moved||nodes)rebuild(P);if(nodes)rebuild(Ln);
 snPlan=null;snPrev.clearLayers();$('snApply').disabled=true;
 $('snInfo').innerHTML=`<b>انجام شد:</b> ${moved} نقطه چسبانده شد، ${nodes} رأس (Node) در خط ایجاد شد.`;
 toast(`${moved} نقطه چسبید، ${nodes} Node ایجاد شد`,5000)};
function edReset(){ed.pts=[];ed.sn=[];ed.src=null;ed.inPlace=false;ed.sel=null;edLine.setLatLngs([]);edG.clearLayers()}
function getEditL(){
 if(!editL||!layers.includes(editL)){editL=mkLayer('ویرایش‌ها',{type:'FeatureCollection',features:[]},true);editL.color='#8e44ad';editL.icon='diamond'}
 if(!editL.on){editL.on=true;editL.lyr.addTo(map)}
 return editL}
async function startEdit(L_,f){
 if(ed.pts.length>1&&!await dlg('خط ثبت‌نشده فعلی کنار گذاشته شود؟'))return;
 const c=f.geometry.coordinates;edReset();clearPP();
 ed.mode='line';ed.src={f,L_};ed.inPlace=(L_===editL);ed.pts=c.map(v=>L.latLng(v[1],v[0]));ed.sn=c.map(()=>false);
 sheets.forEach(x=>$(x).classList.remove('show'));setMk(false);setDraw(false);setRuler(false);setRt(false);setId(false);
 $('sEdit').classList.add('show');setEd(true);$('cross').style.display='none';edDraw();
 try{map.fitBounds(edLine.getBounds(),{padding:[40,40]})}catch(e){}}
$('eNew').onclick=async()=>{if(ed.pts.length>1&&!await dlg('خط ثبت‌نشده کنار گذاشته شود؟'))return;edReset();ed.mode='line';edInfo()};
$('ePt').onclick=()=>{ed.mode='point';edInfo()};
$('eAttr').onclick=()=>{clearPP();clearMv();ed.mode='attr';edInfo()};
$('eEnd').onclick=()=>{ed.front=!ed.front;edInfo()};
$('eUndo').onclick=()=>{if(ed.mode==='point')clearPP();else if(ed.mode==='line'&&ed.pts.length){ed.front?(ed.pts.shift(),ed.sn.shift()):(ed.pts.pop(),ed.sn.pop());ed.sel=null;edDraw()}edInfo()};
$('eDelV').onclick=()=>{if(ed.sel==null)return;ed.pts.splice(ed.sel,1);ed.sn.splice(ed.sel,1);ed.sel=null;edDraw();edInfo()};
$('eCancel').onclick=async()=>{if(ed.pts.length>1&&!await dlg('تغییرات ثبت‌نشده حذف شود؟'))return;edReset();clearPP();clearMv();ed.mode='attr';edInfo()};
$('eSave').onclick=async()=>{
 const nm=$('eName').value.trim();
 if(ed.mode==='move'){
  if(!ed.mv||!ed.mvM)return;const mv=ed.mv,ll=ed.mvM.getLatLng(),L_=mv.L_;
  const fx=await userFix(true);if(!fx||ed.mv!==mv)return;
  mv.f.geometry.coordinates=[+ll.lng.toFixed(7),+ll.lat.toFixed(7)];applyStamp(mv.f,fx,'ویرایش');rebuild(L_);clearMv();ed.mode='attr';edInfo();return toast('موقعیت نقطه ذخیره شد')}
 if(ed.mode==='attr')return toast('در حالت «اطلاعات عارضه»، ذخیره از داخل پنجره هر عارضه انجام می‌شود');
 if(ed.mode==='point'){
  if(!ed.pp)return toast('ابتدا روی یک خط ضربه بزنید');
  const fx=await userFix(true);if(!fx||!ed.pp)return;
  const p=ed.pp,pr={'نام':nm||'نقطه روی خط','تاریخ شمسی':jalali(),'منبع':p.L_.name};
  const ln=p.f.properties&&(p.f.properties['نام']||p.f.properties.name);if(ln)pr['نام خط']=ln;
  pr['فاصله از ابتدای خط (متر)']=Math.round(p.loc*10)/10;
  const pc=[+p.latlng.lng.toFixed(7),+p.latlng.lat.toFixed(7)];let nd=false;
  if($('eNode').checked&&p.type==='line'&&ensureNode(p.c,pc)){nd=true;applyStamp(p.f,fx,'ویرایش');rebuild(p.L_)}
  const E=getEditL(),nf={type:'Feature',properties:pr,geometry:{type:'Point',coordinates:pc}};applyStamp(nf,fx,'ایجاد');E.geo.features.push(nf);
  rebuild(E);clearPP();$('eName').value='';edInfo();return toast('نقطه در «ویرایش‌ها» ثبت شد'+(nd?' و رأس (Node) روی خط «'+p.L_.name+'» ایجاد شد':''))}
 if(ed.mode!=='line'||ed.pts.length<2)return toast('حداقل دو رأس لازم است');
 const fx=await userFix(true);if(!fx||ed.pts.length<2)return;
 const co=ed.pts.map(p=>[+p.lng.toFixed(7),+p.lat.toFixed(7)]),len=Math.round(rLen(ed.pts)*100)/100;
 const jr=$('eNode').checked?joinLineVertices(co,ed.src?ed.src.f:null,0.2):null;
 if(ed.src&&ed.inPlace){const f=ed.src.f;f.geometry.coordinates=co;f.properties=f.properties||{};f.properties['طول (متر)']=len;f.properties['تاریخ ویرایش']=jalali();if(nm)f.properties['نام']=nm;applyStamp(f,fx,'ویرایش');rebuild(ed.src.L_)}
 else{const pr=Object.assign({},ed.src?ed.src.f.properties:{});
  if(ed.src){pr['منبع']=ed.src.L_.name;pr['ویرایش‌شده']='بله'}
  pr['نام']=nm||pr['نام']||'خط جدید';pr['تاریخ شمسی']=jalali();pr['طول (متر)']=len;
  const E=getEditL(),nf={type:'Feature',properties:pr,geometry:{type:'LineString',coordinates:co}};applyStamp(nf,fx,'ایجاد');E.geo.features.push(nf);rebuild(E)}
 if(jr){jr.touchedF.forEach(ff=>applyStamp(ff,fx,'ویرایش'));jr.touched.forEach(L_=>rebuild(L_))}
 edReset();$('eName').value='';ed.mode='line';edInfo();toast((ed.src&&ed.inPlace?'خط ویرایش شد':'خط در «ویرایش‌ها» ثبت شد')+(jr&&(jr.nodes||jr.moved)?` | ${jr.nodes} رأس (Node) روی خطوط دیگر ایجاد و ${jr.moved} رأس دقیقاً منطبق شد`:''),5000)};
