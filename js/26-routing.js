/* ---------- Routing ---------- */
const rt={active:false,pick:null,A:null,B:null,mA:null,mB:null,line:null,res:null,tk:0};
const rtG=L.layerGroup();
function fmtDur(s){return s<3600?Math.max(1,Math.round(s/60))+' دقیقه':Math.floor(s/3600)+' ساعت و '+Math.round((s%3600)/60)+' دقیقه'}
function setRt(on){
 rt.active=on;$('rtBtn').classList.toggle('on',on);
 if(on){rt.pick=!rt.A?'A':!rt.B?'B':null;rtMsg()}else rt.pick=null;rtBtns()}
function rtBtns(){$('rtA').className='btn'+(rt.pick==='A'?'':' g');$('rtB').className='btn'+(rt.pick==='B'?'':' g')}
function rtMsg(){
 rtBtns();
 if(rt.res)return;
 $('rtInfo').textContent=rt.pick==='A'?'مبدأ را روی نقشه انتخاب کنید (یا «مبدأ = موقعیت من»).':rt.pick==='B'?'مقصد را روی نقشه انتخاب کنید.':(rt.A&&rt.B?'':'مبدأ و مقصد را انتخاب کنید.')}
function rtSet(w,ll){
 rt[w]=ll;rtG.addTo(map);
 if(rt['m'+w])rt['m'+w].setLatLng(ll);
 else{
  const m=L.marker(ll,{draggable:true,icon:L.divIcon({className:'',html:`<div class="rv" style="background:${w==='A'?'#27ae60':'#c0392b'};width:28px;height:28px;line-height:24px;font-size:14px">${w}</div>`,iconSize:[28,28],iconAnchor:[14,14]})}).addTo(rtG);
  m.on('dragend',e=>{rt[w]=e.target.getLatLng();if(rt.A&&rt.B)rtCalc()});rt['m'+w]=m}
 if(rt.A&&rt.B){rt.pick=null;rtBtns();rtCalc()}else{rt.pick=w==='A'?'B':'A';rtMsg()}}
function rtClear(){
 rt.tk++;rtDrop();[rt.mA,rt.mB].forEach(x=>x&&rtG.removeLayer(x));
 rt.A=rt.B=rt.mA=rt.mB=rt.line=rt.res=null;rt.pick='A';rtMsg();$('rtInfo').textContent='مبدأ را روی نقشه انتخاب کنید.'}
$('rtBtn').onclick=()=>openSheet('sRoute');
$('rtA').onclick=()=>{rt.pick='A';rtMsg();toast('مبدأ را روی نقشه انتخاب کنید',2500)};
$('rtB').onclick=()=>{rt.pick='B';rtMsg();toast('مقصد را روی نقشه انتخاب کنید',2500)};
function clearSearch(quiet){
 lastRes=[];$('sQ').value='';$('sRes').innerHTML='';$('sInfo').textContent='';
 const sc=$('sScanned');if(sc){sc.style.display='none';sc.innerHTML=''}
 $('rtPick').style.display='none';
 if(!quiet)toast('اطلاعات جستجو پاک شد',2500)}
$('sClr').onclick=()=>clearSearch();
function rtFromFeature(w,f,openRoute){
 const c=featC(f);if(!c)return toast('موقعیت این عارضه مشخص نیست');
 rtSet(w,L.latLng(c[1],c[0]));
 if(openRoute){
  if(w==='B'&&!rt.A&&myPos)rtSet('A',L.latLng(myPos[0],myPos[1]));
  openSheet('sRoute');
  if(!rt.A)toast('مقصد ثبت شد؛ مبدأ را روی نقشه بزنید یا «مبدأ = موقعیت من» را بزنید',5000)}}
function rtPickList(w){
 const box=$('rtPick');
 if(!lastRes.length){box.style.display='none';toast('جستجویی انجام نشده است؛ '+(w==='A'?'مبدأ':'مقصد')+' را با تکان دادن نقشه انتخاب کنید',4000);return rtPickMap(w)}
 box.style.display='';box.innerHTML=`<div style="font-size:12px;color:#555;margin:2px 0 4px">${w==='A'?'مبدأ':'مقصد'} را از نتیجه‌ی آخرین جستجو انتخاب کنید:</div>`;
 lastRes.slice(0,60).forEach(r=>{
  const p=r.f.properties||{},t=p['نام']||p.name||p.Name||p[r.k]||'بدون نام',d=document.createElement('div');
  d.className='lay';d.style.cssText='cursor:pointer;margin:3px 0';
  d.innerHTML=`<b>${esc(t)}</b><div style="font-size:12px">${esc(r.L_.name)}${/Point/.test(r.f.geometry.type)?'':' — (مرکز عارضه)'}</div>`;
  d.onclick=()=>{box.style.display='none';rtFromFeature(w,r.f,false)};box.appendChild(d)});
 const x=document.createElement('button');x.className='btn r';x.style.cssText='padding:4px 10px;font-size:12px;margin:4px';x.textContent='بستن فهرست';x.onclick=()=>{box.style.display='none'};box.appendChild(x)}
$('rtAS').onclick=()=>rtPickList('A');$('rtBS').onclick=()=>rtPickList('B');
$('rtMe').onclick=()=>{if(!myPos)return toast('ابتدا «موقعیت من» را فعال کنید');rtSet('A',L.latLng(myPos[0],myPos[1]))};
$('rtGo').onclick=()=>rtCalc();
$('rtClr').onclick=rtClear;
$('rtSwap').onclick=()=>{if(!rt.A||!rt.B)return toast('هر دو نقطه لازم است');const a=rt.A,b=rt.B;rt.A=b;rt.B=a;rt.mA.setLatLng(b);rt.mB.setLatLng(a);rtCalc()};
$('rtSave').onclick=async()=>{
 if(!rt.res)return toast('ابتدا مسیر را محاسبه کنید');
 const fx=await userFix(true);if(!fx||!rt.res)return;
 const r=rt.res,geo={type:'FeatureCollection',features:[{type:'Feature',properties:{'نام':'مسیر','طول (متر)':Math.round(r.len*10)/10,'روش':r.method,...(r.dur?{'زمان (دقیقه)':Math.round(r.dur/60),'ترافیک':r.traffic?'لحاظ شده':'لحاظ نشده'}:{}),'مبدأ':rt.A.lat.toFixed(6)+', '+rt.A.lng.toFixed(6),'مقصد':rt.B.lat.toFixed(6)+', '+rt.B.lng.toFixed(6),'تاریخ شمسی':jalali(),'زمان':greg()},geometry:{type:'LineString',coordinates:r.coords.map(c=>[+c[0].toFixed(7),+c[1].toFixed(7)])}}]};
 applyStamp(geo.features[0],fx,'ایجاد');
 addLayer('مسیر '+fmtD(r.len),geo)};
function rtLine(){const a=rt.A,b=rt.B;return{coords:[[a.lng,a.lat],[b.lng,b.lat]],len:turf.distance([a.lng,a.lat],[b.lng,b.lat],{units:'meters'}),dur:null,method:'خط مستقیم (فاصله هوایی)',straight:true}}
async function rtOnline(p){
 const a=rt.A,b=rt.B,co=`${a.lng.toFixed(6)},${a.lat.toFixed(6)};${b.lng.toFixed(6)},${b.lat.toFixed(6)}`;
 const hosts=[`https://routing.openstreetmap.de/routed-${p}/route/v1/driving/`].concat(p==='car'?['https://router.project-osrm.org/route/v1/driving/']:[]);
 let err=new Error('پاسخی دریافت نشد');
 for(const h of hosts){
  try{
   const c=new AbortController(),t=setTimeout(()=>c.abort(),12000);
   const r=await fetch(h+co+'?overview=full&geometries=geojson&alternatives=3&steps=false',{signal:c.signal});clearTimeout(t);
   if(!r.ok)throw new Error('HTTP '+r.status);
   const j=await r.json();
   if(j.code!=='Ok'||!j.routes||!j.routes.length)throw new Error(j.message||j.code||'مسیری پیدا نشد');
   const best=j.routes.reduce((m,x)=>x.distance<m.distance?x:m);
   return{coords:best.geometry.coordinates,len:best.distance,dur:best.duration,method:'OSRM آنلاین ('+{car:'خودرو',bike:'دوچرخه',foot:'پیاده'}[p]+')'+(j.routes.length>1?' – کوتاه‌ترین از '+j.routes.length+' مسیر پیشنهادی':'')}}
  catch(e){err=e.name==='AbortError'?new Error('زمان پاسخ سرویس تمام شد'):e}}
 throw err}
/* ---- Neshan (traffic-aware) routing: needs the user's own Api-Key, stored only on this device ---- */
const nsKey=()=>{try{return(localStorage.getItem('rn_neshan_key')||'').trim()}catch(e){return''}};
function nsDecode(s,pr){let i=0,la=0,lo=0;const o=[],f=Math.pow(10,pr);
 while(i<s.length){let b,sh=0,r=0;
  do{b=s.charCodeAt(i++)-63;r|=(b&31)<<sh;sh+=5}while(b>=32&&i<s.length);la+=(r&1)?~(r>>1):(r>>1);
  sh=0;r=0;do{b=s.charCodeAt(i++)-63;r|=(b&31)<<sh;sh+=5}while(b>=32&&i<s.length);lo+=(r&1)?~(r>>1):(r>>1);
  o.push([lo/f,la/f])}
 return o}
function nsParse(j,A){
 const rs=(j&&j.routes)||[];
 if(!rs.length)throw new Error((j&&j.message)||'مسیری پیدا نشد');
 const pl=p=>p?(typeof p==='string'?p:(p.points||'')):'',val=x=>x==null?0:(typeof x==='object'?(+x.value||0):(+x||0));
 const near=c=>c&&hav(A.lng,A.lat,c[0],c[1])<5000;
 const geom=(strs)=>{for(const pr of [5,6]){const pts=[];
   strs.forEach(s=>{nsDecode(s,pr).forEach(c=>{const l=pts[pts.length-1];if(!l||l[0]!==c[0]||l[1]!==c[1])pts.push(c)})});
   if(pts.length>=2&&near(pts[0]))return pts}
  return null};
 const list=[];
 rs.forEach(r=>{
  let len=0,dur=0;const st=[];
  (r.legs||[]).forEach(l=>{len+=val(l.distance);dur+=val(l.duration);(l.steps||[]).forEach(s=>{const q=pl(s.polyline);if(q)st.push(q)})});
  let pts=st.length?geom(st):null;
  if(!pts){const o=pl(r.overview_polyline);pts=o?geom([o]):null}
  if(pts&&dur>0)list.push({pts,len,dur})});
 if(!list.length)throw new Error('پاسخ نشان قابل خواندن نبود');
 const best=list.reduce((m,x)=>x.dur<m.dur?x:m);
 return{coords:best.pts,len:best.len||0,dur:best.dur,traffic:true,stamp:Date.now(),
  method:'نشان — مسیریابی با ترافیک زنده (خودرو)'+(list.length>1?' – سریع‌ترین از '+list.length+' مسیر پیشنهادی':'')}}
async function rtNeshan(){
 const a=rt.A,b=rt.B,key=nsKey();
 const url='https://api.neshan.org/v4/direction?type=car&origin='+a.lat.toFixed(6)+','+a.lng.toFixed(6)+'&destination='+b.lat.toFixed(6)+','+b.lng.toFixed(6)+'&alternative=true';
 const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);let r;
 try{r=await fetch(url,{headers:{'Api-Key':key},signal:c.signal,cache:'no-store'})}
 catch(e){throw e.name==='AbortError'?new Error('زمان پاسخ سرویس تمام شد'):new Error('اتصال به سرویس نشان برقرار نشد (اینترنت، فیلتر یا محدودیت کلید)')}
 finally{clearTimeout(t)}
 let j=null;try{j=await r.json()}catch(_){}
 if(r.status===401||r.status===403)throw new Error('کلید نشان نامعتبر است یا اجازه‌ی این سرویس را ندارد');
 if(r.status===429)throw new Error('سقف تعداد درخواست کلید نشان پر شده است');
 if(!r.ok)throw new Error('HTTP '+r.status+((j&&j.message)?' — '+j.message:''));
 return nsParse(j,a)}
(()=>{const el=$('rtKey');if(!el)return;
 try{el.value=localStorage.getItem('rn_neshan_key')||''}catch(e){}
 el.onchange=()=>{try{const v=el.value.trim();if(v)localStorage.setItem('rn_neshan_key',v);else localStorage.removeItem('rn_neshan_key');toast(v?'کلید نشان ذخیره شد':'کلید نشان پاک شد',2500)}catch(e){toast('ذخیره‌ی کلید ممکن نشد')}}})();
/* offline: Dijkstra on the line layers currently visible */
function hav(x1,y1,x2,y2){const r=Math.PI/180,dl=(y2-y1)*r,dn=(x2-x1)*r,a=Math.sin(dl/2)**2+Math.cos(y1*r)*Math.cos(y2*r)*Math.sin(dn/2)**2;return 12742000*Math.asin(Math.min(1,Math.sqrt(a)))}
class Heap{constructor(){this.a=[]}get size(){return this.a.length}
 push(k,v){const a=this.a;a.push([k,v]);let i=a.length-1;while(i>0){const p=(i-1)>>1;if(a[p][0]<=a[i][0])break;[a[p],a[i]]=[a[i],a[p]];i=p}}
 pop(){const a=this.a,t=a[0],l=a.pop();if(a.length){a[0]=l;let i=0;for(;;){let c=2*i+1;if(c>=a.length)break;if(c+1<a.length&&a[c+1][0]<a[c][0])c++;if(a[i][0]<=a[c][0])break;[a[i],a[c]]=[a[c],a[i]];i=c}}return t}}
function linesOf(g,o=[]){if(!g)return o;if(g.type==='LineString')o.push(g.coordinates);else if(g.type==='MultiLineString')g.coordinates.forEach(c=>o.push(c));else if(g.type==='GeometryCollection')g.geometries.forEach(x=>linesOf(x,o));return o}
function pathOnNet(X,Y,E,A,B){
 const adj=X.map(()=>[]);
 E.forEach(([u,v])=>{const d=hav(X[u],Y[u],X[v],Y[v]);adj[u].push([v,d]);adj[v].push([u,d])});
 const snap=ll=>{const cs=Math.max(.01,Math.cos(ll.lat*Math.PI/180));let best=null;
  for(let i=0;i<E.length;i++){const u=E[i][0],v=E[i][1],ax=X[u],ay=Y[u],dx=(X[v]-ax)*cs,dy=Y[v]-ay,px=(ll.lng-ax)*cs,py=ll.lat-ay,l2=dx*dx+dy*dy;
   let t=l2?(px*dx+py*dy)/l2:0;t=Math.max(0,Math.min(1,t));
   const qx=ax+(X[v]-ax)*t,qy=ay+dy*t,d2=((ll.lng-qx)*cs)**2+(ll.lat-qy)**2;
   if(!best||d2<best.d2)best={d2,i,x:qx,y:qy}}
  best.m=hav(ll.lng,ll.lat,best.x,best.y);return best};
 const sa=snap(A),sb=snap(B);
 if(sa.m>3000)throw new Error('مبدأ '+Math.round(sa.m)+' متر از شبکه خطی دور است');
 if(sb.m>3000)throw new Error('مقصد '+Math.round(sb.m)+' متر از شبکه خطی دور است');
 const addV=s=>{const u=E[s.i][0],v=E[s.i][1],n=X.length;X.push(s.x);Y.push(s.y);adj.push([]);
  const du=hav(s.x,s.y,X[u],Y[u]),dv=hav(s.x,s.y,X[v],Y[v]);adj[n].push([u,du],[v,dv]);adj[u].push([n,du]);adj[v].push([n,dv]);return n};
 const na=addV(sa),nb=addV(sb);
 if(sa.i===sb.i){const d=hav(X[na],Y[na],X[nb],Y[nb]);adj[na].push([nb,d]);adj[nb].push([na,d])}
 const N=X.length,dist=new Float64Array(N).fill(Infinity),prev=new Int32Array(N).fill(-1),h=new Heap();
 dist[na]=0;h.push(0,na);
 while(h.size){const[d,u]=h.pop();if(d>dist[u])continue;if(u===nb)break;
  for(const[v,w]of adj[u]){const nd=d+w;if(nd<dist[v]){dist[v]=nd;prev[v]=u;h.push(nd,v)}}}
 if(!isFinite(dist[nb]))throw new Error('بین مبدأ و مقصد روی شبکه مسیری نیست (خطوط به هم متصل نیستند)');
 const path=[];for(let u=nb;u!==-1;u=prev[u])path.push([X[u],Y[u]]);path.reverse();
 return{coords:path,len:dist[nb],ma:sa.m,mb:sb.m}}
function rtNet(){
 const ids=new Map(),X=[],Y=[],E=[];
 const nid=(x,y)=>{const k=Math.round(x*1e6)+','+Math.round(y*1e6);let i=ids.get(k);if(i===undefined){i=X.length;ids.set(k,i);X.push(x);Y.push(y)}return i};
 layers.forEach(L_=>{if(!L_.on)return;L_.geo.features.forEach(f=>linesOf(f.geometry).forEach(c=>{let p=null;for(const q of c){const n=nid(q[0],q[1]);if(p!==null&&p!==n)E.push([p,n]);p=n}}))});
 if(!E.length)throw new Error('هیچ لایه خطی فعالی برای ساخت شبکه وجود ندارد');
 if(E.length>600000)throw new Error('شبکه بیش از حد بزرگ است');
 const r=pathOnNet(X,Y,E,rt.A,rt.B);
 return{coords:r.coords,len:r.len,dur:null,method:'شبکه خطی لایه‌های فعال (دایکسترا، '+E.length+' پاره‌خط)',note:'فاصله اتصال مبدأ/مقصد به شبکه: '+Math.round(r.ma)+' / '+Math.round(r.mb)+' متر (در طول مسیر حساب نشده)'}}
/* ---------- Route styles per travel mode + animated vehicle (back and forth) ---------- */
const RT_ST={
 car:{col:'#1565c0',w:6,dash:null,cap:'round',ico:'🚗',nm:'رانندگی (خودرو)',k:1},
 moto:{col:'#6a1b9a',w:5,dash:null,cap:'round',ico:'🏍️',nm:'موتورسیکلت (مسیر خودرو)',k:.9},
 bike:{col:'#e65100',w:5,dash:'18 8',cap:'butt',ico:'🚲',nm:'دوچرخه‌سواری',k:1.15},
 foot:{col:'#2e7d32',w:5,dash:'5 9',cap:'round',ico:'🚶',nm:'پیاده‌روی',k:1.4},
 net:{col:'#00796b',w:5,dash:null,cap:'round',ico:'🚐',nm:'شبکه خطی لایه‌ها (آفلاین)',k:1},
 line:{col:'#c0392b',w:4,dash:'8 8',cap:'butt',ico:'✈️',nm:'خط مستقیم (هوایی)',k:.8}};
const rtAn={mk:null,tr:null,raf:0,run:true,pa:0,t0:0,cum:null,ll:null,tot:0,leg:6000,lastT:0};
function rtAnimStop(){
 if(rtAn.raf){cancelAnimationFrame(rtAn.raf);rtAn.raf=0}
 if(rtAn.mk){rtG.removeLayer(rtAn.mk);rtAn.mk=null}
 if(rtAn.tr){rtG.removeLayer(rtAn.tr);rtAn.tr=null}
 rtAn.ll=null}
function rtDrop(){
 rtAnimStop();
 ['line','cas'].forEach(k=>{if(rt[k]){rtG.removeLayer(rt[k]);rt[k]=null}})}
function rtAnimBtn(){$('rtAnim').textContent=rtAn.run?'⏸ توقف حرکت':'▶ ادامه حرکت'}
function rtAnimStart(res,st,ll){
 if(ll.length<2)return;
 const n=ll.length,cum=new Float64Array(n);
 for(let i=1;i<n;i++)cum[i]=cum[i-1]+hav(ll[i-1][1],ll[i-1][0],ll[i][1],ll[i][0]);
 rtAn.cum=cum;rtAn.ll=ll;rtAn.tot=cum[n-1]||1;
 rtAn.leg=Math.min(20000,Math.max(6000,(4000+rtAn.tot*.6)*st.k));
 rtAn.t0=performance.now();rtAn.run=true;rtAn.lastT=0;rtAnimBtn();
 rtAn.tr=L.polyline([],{color:'#fff',weight:Math.max(2,st.w-2),opacity:.75,lineCap:'round',lineJoin:'round',interactive:false}).addTo(rtG);
 rtAn.mk=L.marker(ll[0],{interactive:false,keyboard:false,zIndexOffset:1500,icon:L.divIcon({className:'',html:'<div class="rtv" style="border-color:'+st.col+'">'+st.ico+'</div>',iconSize:[36,36],iconAnchor:[18,18]})}).addTo(rtG);
 rtAn.raf=requestAnimationFrame(rtAnimFrame)}
function rtAnimFrame(now){
 if(!rtAn.ll)return;
 rtAn.raf=requestAnimationFrame(rtAnimFrame);
 if(!rtAn.run)return;
 const pp=$('rtPP').checked,hold=900,leg=rtAn.leg,cyc=pp?2*(leg+hold):leg+hold;
 let t=(now-rtAn.t0)%cyc,dir=1;
 if(pp&&t>=leg+hold){t-=leg+hold;dir=-1}
 let f=Math.min(1,t/leg);f=f<.5?2*f*f:1-Math.pow(-2*f+2,2)/2;
 const cum=rtAn.cum,ll=rtAn.ll,d=(dir===1?f:1-f)*rtAn.tot;
 let lo=0,hi=cum.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(cum[m]<=d)lo=m;else hi=m}
 const seg=cum[hi]-cum[lo],u=seg>0?Math.min(1,Math.max(0,(d-cum[lo])/seg)):0,
  p=[ll[lo][0]+(ll[hi][0]-ll[lo][0])*u,ll[lo][1]+(ll[hi][1]-ll[lo][1])*u];
 rtAn.mk.setLatLng(p);
 if(now-rtAn.lastT>90){rtAn.lastT=now;
  rtAn.tr.setLatLngs(dir===1?ll.slice(0,lo+1).concat([p]):[p].concat(ll.slice(lo+1)))}}
$('rtAnim').onclick=()=>{
 if(!rtAn.ll)return toast('ابتدا مسیر را محاسبه کنید');
 const now=performance.now();
 if(rtAn.run){rtAn.run=false;rtAn.pa=now}else{rtAn.run=true;rtAn.t0+=now-rtAn.pa}
 rtAnimBtn()};
$('rtPP').onchange=()=>{rtAn.t0=performance.now()};
function rtShow(res,notes){
 rtDrop();
 const st=RT_ST[res.kind]||RT_ST.car,ll=res.coords.map(c=>[c[1],c[0]]);
 rt.cas=L.polyline(ll,{color:'#fff',weight:st.w+5,opacity:.85,lineCap:'round',lineJoin:'round',interactive:false}).addTo(rtG);
 rt.line=L.polyline(ll,{color:st.col,weight:st.w,opacity:.95,dashArray:st.dash,lineCap:st.cap,lineJoin:'round'}).addTo(rtG);
 rtAnimStart(res,st,ll);
 rt.res=res;
 try{map.fitBounds(rt.line.getBounds(),{paddingTopLeft:[30,70],paddingBottomRight:[30,Math.round(innerHeight*.5)]})}catch(e){}
 $('rtInfo').innerHTML=`<span style="font-size:15px">${(RT_ST[res.kind]||RT_ST.car).ico} <b>${(RT_ST[res.kind]||RT_ST.car).nm}</b></span><br>طول مسیر: <b style="font-size:20px">${fmtD(res.len)}</b>`+(res.dur?` | ${res.traffic?'زمان با ترافیک':'زمان تقریبی (بدون ترافیک)'}: <b>${fmtDur(res.dur)}</b>`:'')
  +`<br><span style="font-size:12px;color:#555">روش: ${esc(res.method)}</span>`
  +(res.traffic?`<br><span style="font-size:12px;color:#1b5e20">🚦 ترافیک لحظه‌ای لحاظ شده (محاسبه در ساعت ${new Date(res.stamp||Date.now()).toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit'})}؛ با تغییر ترافیک دوباره محاسبه کنید)</span>`:((res.kind==='car'||res.kind==='moto')&&res.dur?`<br><span style="font-size:12px;color:#8a5a00">⚠ این زمان بدون ترافیک است. برای زمان واقعی در «تنظیمات ← مسیریابی و ترافیک» سرویس نشان و کلید آن را وارد کنید.</span>`:''))
  +(res.note?`<br><span style="font-size:12px;color:#555">${esc(res.note)}</span>`:'')
  +(res.warn?`<br><span style="font-size:12px;color:#a5281b">${esc(res.warn)}</span>`:'')
  +(notes.length?`<br><span style="font-size:11px;color:#888">${notes.map(esc).join(' | ')}</span>`:'')}
async function rtCalc(){
 if(!rt.A||!rt.B)return toast('ابتدا مبدأ و مقصد را انتخاب کنید');
 const mode=$('rtMode').value,tk=++rt.tk,notes=[];let res=null;
 rt.res=null;rtDrop();
 $('rtInfo').textContent='در حال مسیریابی ...';
 const tryR=async(n,fn)=>{try{return await fn()}catch(e){notes.push(n+': '+e.message);return null}};
 if(mode==='line')res=rtLine();
 else if(mode==='net')res=await tryR('شبکه خطی',async()=>rtNet());
 else{
  const prof=(mode==='auto'||mode==='moto')?'car':mode;
  if(navigator.onLine){
   const wantNs=prof==='car'&&S.rtProv==='neshan';
   if(wantNs&&!nsKey())notes.push('کلید نشان وارد نشده است (تنظیمات ← مسیریابی و ترافیک)');
   if(wantNs&&nsKey())res=await tryR('نشان',()=>rtNeshan());
   if(!res){res=await tryR('سرویس آنلاین',()=>rtOnline(prof));if(res&&wantNs)res.warn='ترافیک لحاظ نشد؛ مسیر با OSRM (بدون ترافیک) محاسبه شد'}
   if(res)res.kind=mode==='moto'?'moto':prof}else notes.push('دستگاه آفلاین است');
  if(!res&&mode==='auto')res=await tryR('شبکه خطی',async()=>rtNet());
  if(!res&&mode==='auto'){res=rtLine();res.warn='مسیر جاده‌ای پیدا نشد؛ فقط فاصله هوایی نمایش داده شد'}}
 if(tk!==rt.tk)return;
 if(res&&!res.kind)res.kind=res.straight?'line':'net';
 if(!res){$('rtInfo').innerHTML='<span style="color:#a5281b">مسیریابی ناموفق: '+notes.map(esc).join(' | ')+'</span>';return}
 rtShow(res,notes)}
