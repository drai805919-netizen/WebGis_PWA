/* ---------- Proximity alert: beep when the user gets within a chosen distance of a feature ---------- */
const PX={on:false,watch:null,fix:null,near:null,timer:null,wl:null,ac:null,hold:new Map(),sel:new Set(),bb:new WeakMap()};
const pxG=L.layerGroup().addTo(map);let pxCircle=null;
const PX_DIRS=['شمال','شمال‌شرق','شرق','جنوب‌شرق','جنوب','جنوب‌غرب','غرب','شمال‌غرب'];
const pxDir=(dx,dy)=>Math.hypot(dx,dy)<1?'':PX_DIRS[Math.round(((Math.atan2(dx,dy)*180/Math.PI+360)%360)/45)%8];
function pxAudio(){try{if(!PX.ac)PX.ac=new(window.AudioContext||window.webkitAudioContext)();if(PX.ac.state==='suspended')PX.ac.resume();return PX.ac}catch(e){return null}}
function pxTone(ac,t,f,dur,vol,type){const o=ac.createOscillator(),g=ac.createGain();o.type=type||'sine';o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+dur+.02)}
/* kind: 'one' | 'two' | 'park' (short tick) | 'enter' (attention) */
function pxBeep(kind){
 const ac=pxAudio();if(!ac)return;const v=Math.max(.05,Math.min(1,S.prxVol)),t=ac.currentTime+.02,sd=S.prxSound;
 if(kind==='enter'){[0,.2,.4].forEach((d,i)=>pxTone(ac,t+d,1200+i*200,.15,v,'square'));return}
 if(kind==='park'){pxTone(ac,t,sd==='low'?520:1000,.09,v,sd==='low'?'triangle':'square');return}
 if(sd==='one'){pxTone(ac,t,1000,.25,v)}
 else if(sd==='low'){pxTone(ac,t,520,.35,v,'triangle')}
 else{pxTone(ac,t,900,.12,v);pxTone(ac,t+.17,1300,.12,v)}}
function pxVib(p){try{if(S.prxVib&&navigator.vibrate)navigator.vibrate(p)}catch(e){}}
function pxBB(g){
 const c=g.coordinates;let r=PX.bb.get(g);
 if(!r||r.ref!==c){const b=[1e9,1e9,-1e9,-1e9];fxAllCoords(g,v=>{if(v[0]<b[0])b[0]=v[0];if(v[1]<b[1])b[1]=v[1];if(v[0]>b[2])b[2]=v[0];if(v[1]>b[3])b[3]=v[1]});r={ref:c,b};PX.bb.set(g,r)}
 return r.b}
/* distance (m) from fix to a feature + nearest point; polygon containing the user = 0 */
function pxDist(f,cx,cy){
 const k=fxK(cy),P=(x,y)=>[(x-cx)*k*fxKM,(y-cy)*fxKM];let best=null;
 const upd=(d,x,y)=>{if(!best||d<best.d)best={d,x,y}};
 const parts={pts:[],lines:[],polys:[]};
 const walk=g=>{if(!g)return;switch(g.type){case'Point':parts.pts.push(g.coordinates);break;case'MultiPoint':g.coordinates.forEach(c=>parts.pts.push(c));break;case'LineString':parts.lines.push(g.coordinates);break;case'MultiLineString':g.coordinates.forEach(c=>parts.lines.push(c));break;case'Polygon':parts.polys.push(g.coordinates);break;case'MultiPolygon':g.coordinates.forEach(p=>parts.polys.push(p));break;case'GeometryCollection':g.geometries.forEach(walk)}};
 walk(f.geometry);
 parts.pts.forEach(c=>{const q=P(c[0],c[1]);upd(Math.hypot(q[0],q[1]),q[0],q[1])});
 const seg=(a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l2=dx*dx+dy*dy;let t=l2?(-(a[0]*dx+a[1]*dy))/l2:0;t=t<0?0:t>1?1:t;const x=a[0]+dx*t,y=a[1]+dy*t;upd(Math.hypot(x,y),x,y)};
 parts.lines.forEach(c=>{let p0=null;c.forEach(v=>{const q=P(v[0],v[1]);if(p0)seg(p0,q);else upd(Math.hypot(q[0],q[1]),q[0],q[1]);p0=q})});
 parts.polys.forEach(poly=>{
  const rings=poly.map(r=>r.map(v=>P(v[0],v[1])));
  const inR=(r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){if(((r[i][1]>0)!==(r[j][1]>0))&&(0<(r[j][0]-r[i][0])*(0-r[i][1])/(r[j][1]-r[i][1])+r[i][0]))c=!c}return c};
  if(inR(rings[0])&&!rings.slice(1).some(inR)){upd(0,0,0);return}
  rings.forEach(r=>{for(let i=1;i<r.length;i++)seg(r[i-1],r[i])})});
 if(!best)return null;
 return{d:best.d,dir:pxDir(best.x,best.y),ll:[cx+best.x/(k*fxKM),cy+best.y/fxKM]}}
const pxName=f=>{const p=f.properties||{};for(const k of['نام','name','Name','عنوان','title','کد','code','id','ID'])if(p[k]!=null&&String(p[k]).trim()!==''&&!isImg(p[k]))return String(p[k]).slice(0,40);return geoFa(f.geometry)};
function pxLayersUI(){
 const el=$('pxLayers');el.innerHTML='';
 if(!layers.length){el.innerHTML='<div style="color:#a5281b;font-size:13px">لایه‌ای بارگذاری نشده است.</div>';return}
 layers.forEach(L_=>{
  if(!PX.on&&!PX.sel.has(L_.id)&&L_.on&&!L_.res)PX.sel.add(L_.id);
  const lb=document.createElement('label');lb.style.cssText='display:flex;gap:8px;align-items:center;font-size:13px;margin:3px 0';
  lb.innerHTML=`<input type="checkbox" style="width:20px;height:20px;flex:none" ${PX.sel.has(L_.id)?'checked':''}><span>${esc(L_.name)}</span><span style="color:#888;font-size:11px">(${L_.geo.features.length})</span>`;
  lb.querySelector('input').onchange=e=>{e.target.checked?PX.sel.add(L_.id):PX.sel.delete(L_.id)};
  el.appendChild(lb)})}
function pxGo(n){
 if(!n||!PX.fix)return;
 try{map.fitBounds(L.latLngBounds([[n.ll[1],n.ll[0]],[PX.fix.lat,PX.fix.lng]]),{paddingTopLeft:[40,70],paddingBottomRight:[40,Math.round(innerHeight*.5)],maxZoom:20})}catch(e){}
 pulse(n.f,{color:'#e91e63'});
 if(n.L_.on)setTimeout(()=>reopen(n.L_,n.f),450)}
function pxUI(){
 $('pxStart').style.display=PX.on?'none':'';$('pxStop').style.display=PX.on?'':'none';$('bPx').classList.toggle('on',PX.on);
 const lst=PX.list||[],n=lst.length,dd=n?(x=>x.d<1?'همین‌جا':Math.round(x.d)+' متر '+x.dir):null;
 let h='';
 if(!PX.on)h='آماده — لایه‌ها و فاصله را انتخاب و «شروع هشدار» را بزنید.';
 else{
  h=PX.fix?`GPS ±${Math.round(PX.fix.acc)} متر`+(PX.fix.acc>S_D()?' — <b style="color:#c0392b">دقت از فاصله هشدار کمتر است</b>':''):'در انتظار GPS ...';
  h+=n?`<br><b style="color:#e91e63">● ${n} عارضه در محدوده‌ی ${S_D()} متری</b> — نزدیک‌ترین: ${esc(lst[0].L_.name)} — ${esc(pxName(lst[0].f))} — ${dd(lst[0])}`:'<br>عارضه‌ای در محدوده‌ی هشدار نیست.';
  h+=`<br><span style="font-size:11px;color:#666"><span style="color:#e91e63">●</span> در محدوده | <span style="color:#f1c40f">◯</span> نزدیک‌ترین | قفل بیداری صفحه: ${PX.wl?'فعال':'غیرفعال'} | حالت: ${S.prxMode==='park'?'بیپ تندشونده':'هشدار هنگام ورود'}</span>`}
 $('pxInfo').innerHTML=h;
 const el=$('pxList');el.innerHTML='';
 if(PX.on&&n){
  lst.slice(0,25).forEach((x,i)=>{
   const r=document.createElement('div');r.className='lay';r.style.cssText='display:flex;align-items:center;gap:8px';
   r.innerHTML=`<span style="color:${i===0?'#f1c40f':'#e91e63'};font-size:20px;flex:none">${i===0?'◉':'●'}</span><span style="flex:1;font-size:13px"><b>${esc(pxName(x.f))}</b><br><span style="font-size:11px;color:#555">${esc(x.L_.name)} | ${dd(x)}</span></span><button class="btn g" style="padding:4px 10px;font-size:12px">نمایش</button>`;
   r.querySelector('button').onclick=()=>pxGo(x);el.appendChild(r)});
  if(n>25){const m=document.createElement('div');m.style.cssText='font-size:11px;color:#888';m.textContent='… '+(n-25)+' عارضه‌ی دیگر (دورتر)';el.appendChild(m)}}
 const ban=$('pxBan');
 if(PX.on&&n){ban.style.display='block';ban.innerHTML=`⚠ ${n>1?n+' عارضه در محدوده — نزدیک‌ترین: ':''}${esc(lst[0].L_.name)} — <b>${esc(pxName(lst[0].f))}</b> — ${dd(lst[0])}`}
 else ban.style.display='none'}
const S_D=()=>Math.max(1,parseFloat($('pxD').value)||S.prxDist);
function pxDraw(list,best){
 pxG.eachLayer(l=>{if(l._pxHL)pxG.removeLayer(l)});
 const add=h=>{h._pxHL=true;h.addTo(pxG)};
 if(best){ /* nearest: yellow ring / wide yellow underlay */
  if(/Point/.test(best.f.geometry.type))add(L.circleMarker([best.ll[1],best.ll[0]],{radius:21,color:'#f1c40f',weight:4,fill:false,interactive:false}));
  else add(L.geoJSON(best.f,{style:()=>({color:'#f1c40f',weight:11,opacity:.6,fillOpacity:0}),interactive:false}))}
 list.forEach(x=>{ /* every feature inside the distance: magenta */
  if(/Point/.test(x.f.geometry.type))add(L.circleMarker([x.ll[1],x.ll[0]],{radius:13,color:'#ffffff',weight:2,fillColor:'#e91e63',fillOpacity:.9,interactive:false}));
  else add(L.geoJSON(x.f,{style:()=>({color:'#e91e63',weight:6,opacity:.95,fillOpacity:.2}),interactive:false}))})}
function pxFix(p){
 const c=p.coords;PX.fix={lng:c.longitude,lat:c.latitude,acc:c.accuracy,t:Date.now()};
 if(typeof myFix!=='undefined')myFix={lat:c.latitude,lon:c.longitude,acc:c.accuracy,t:Date.now()};
 const D=S_D(),cx=c.longitude,cy=c.latitude,k=fxK(cy),dLat=D/fxKM,dLng=D/(fxKM*k),found=[];
 layers.forEach(L_=>{
  if(!PX.sel.has(L_.id)||!L_.on)return;
  L_.geo.features.forEach(f=>{
   const g=f.geometry;if(!g)return;const b=pxBB(g);
   if(b[2]<cx-dLng||b[0]>cx+dLng||b[3]<cy-dLat||b[1]>cy+dLat)return;
   const r=pxDist(f,cx,cy);if(r&&r.d<=D)found.push({L_,f,d:r.d,dir:r.dir,ll:r.ll})})});
 found.sort((a,b)=>a.d-b.d);
 const prevSet=PX.set||new Set(),best=found[0]||null,cur=new Set(found.map(x=>x.f));
 PX.near=best;PX.list=found;PX.set=cur;
 if(pxCircle)pxCircle.setLatLng([cy,cx]).setRadius(D);else pxCircle=L.circle([cy,cx],{radius:D,color:'#e91e63',weight:1.5,fillOpacity:.05,interactive:false}).addTo(pxG);
 /* redraw highlights only when the set of features or the nearest one changes */
 const same=PX.hlSet&&PX.hlSet.size===cur.size&&[...cur].every(f=>PX.hlSet.has(f))&&PX.hlBest===(best&&best.f);
 if(!same){PX.hlSet=cur;PX.hlBest=best&&best.f;pxDraw(found.slice(0,150),best)}
 /* alert for any feature that just entered the distance (not again within the quiet period) */
 const now=Date.now();let first=null;
 found.forEach(x=>{if(!prevSet.has(x.f)){const last=PX.hold.get(x.f)||0;if(now-last>S.prxHold*1000){PX.hold.set(x.f,now);if(!first)first=x}}});
 if(first){pxBeep('enter');pxVib([250,100,250]);toast('⚠ نزدیک «'+pxName(first.f)+'» ('+(first.d<1?'همین‌جا':Math.round(first.d)+' متر')+')'+(found.length>1?' و '+(found.length-1)+' عارضه‌ی دیگر':''),4500)}
 pxUI()}
function pxLoop(){
 clearTimeout(PX.timer);
 if(!PX.on)return;
 let wait=400;
 if(S.prxMode==='park'&&PX.near){pxBeep('park');pxVib(40);wait=Math.max(140,Math.min(1800,160+(PX.near.d/S_D())*1640))}
 PX.timer=setTimeout(pxLoop,wait)}
async function pxLock(){try{if(S.prxWake&&'wakeLock' in navigator){PX.wl=await navigator.wakeLock.request('screen');PX.wl.addEventListener('release',()=>{PX.wl=null;pxUI()})}}catch(e){PX.wl=null}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&PX.on&&!PX.wl)pxLock().then(pxUI)});
async function pxStart(){
 if(PX.on)return;
 if(!navigator.geolocation||!window.isSecureContext)return toast('هشدار نزدیکی فقط روی HTTPS با GPS کار می‌کند',6000);
 if(!PX.sel.size)return toast('حداقل یک لایه را انتخاب کنید');
 S.prxDist=S_D();setSave();pxAudio();pxBeep('one');
 PX.on=true;PX.near=null;PX.hold.clear();
 PX.watch=navigator.geolocation.watchPosition(pxFix,e=>toast('خطای GPS: '+(e.code===1?'اجازه موقعیت داده نشده':'موقعیت در دسترس نیست'),5000),{enableHighAccuracy:true,maximumAge:500,timeout:20000});
 await pxLock();pxLoop();pxUI();toast('هشدار نزدیکی فعال شد؛ صفحه روشن بماند',3500)}
function pxStop(){
 PX.on=false;if(PX.watch!==null){navigator.geolocation.clearWatch(PX.watch);PX.watch=null}
 clearTimeout(PX.timer);try{if(PX.wl)PX.wl.release()}catch(e){}PX.wl=null;PX.near=null;
 pxG.clearLayers();pxCircle=null;PX.list=[];PX.set=null;PX.hlSet=null;PX.hlBest=null;pxUI()}
$('pxStart').onclick=pxStart;$('pxStop').onclick=pxStop;
$('pxTest').onclick=()=>{pxAudio();pxBeep('two');pxVib(120)};
$('pxD').onchange=()=>{const v=S_D();$('pxD').value=v;S.prxDist=v;setSave()};
document.querySelectorAll('#sPrx [data-d]').forEach(b=>b.onclick=()=>{$('pxD').value=b.dataset.d;$('pxD').onchange()});
$('pxBan').onclick=()=>pxGo(PX.near);
$('pxD').value=S.prxDist;
pxUI();
