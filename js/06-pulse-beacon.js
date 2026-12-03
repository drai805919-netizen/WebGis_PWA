/* ---------- نبض گرافیکی عارضه (هاله‌ی رنگی که بزرگ و کوچک می‌شود) ---------- */
const PL={grp:null,rend:null,raf:0,list:[],t0:0,end:0};
function plInit(){
 if(PL.grp)return;
 map.createPane('pulsePane');const pn=map.getPane('pulsePane');pn.style.zIndex=640;pn.style.pointerEvents='none';
 PL.rend=L.svg({pane:'pulsePane'});PL.grp=L.layerGroup().addTo(map)}
function pulseStop(){
 if(PL.raf)cancelAnimationFrame(PL.raf);PL.raf=0;PL.list=[];
 if(PL.grp)PL.grp.clearLayers()}
function plTick(now){
 if(!PL.list.length){PL.raf=0;return}
 const el=now-PL.t0;
 if(el>PL.end){pulseStop();return}
 const s=.5-.5*Math.cos(2*Math.PI*(el/1100)),fade=el>PL.end-700?Math.max(0,(PL.end-el)/700):1;
 PL.list.forEach(o=>{
  try{
   if(o.k==='pt'){o.h.setStyle({radius:12+s*26,fillOpacity:(.12+.5*(1-s))*fade,opacity:(.35+.55*(1-s))*fade});o.c.setStyle({opacity:fade,fillOpacity:fade})}
   else{
    if(o.k==='ln')o.h.setStyle({weight:7+s*20,opacity:(.18+.5*(1-s))*fade});
    else o.h.setStyle({weight:6+s*18,opacity:(.2+.5*(1-s))*fade,fillOpacity:(.08+.3*(1-s))*fade});
    o.c.setStyle({opacity:fade})}
  }catch(e){}});
 PL.raf=requestAnimationFrame(plTick)}
/* g: Feature | Geometry | [lat,lon] | L.LatLng ؛ o: {color,ms} */
function pulse(g,o){
 o=o||{};const col=o.color||'#ff1493';
 try{
  plInit();pulseStop();if(!g)return;
  if(Array.isArray(g)&&g.length&&typeof g[0]==='object'&&g[0]&&g[0].type)g={type:'FeatureCollection',features:g};
  else if(Array.isArray(g))g={type:'Point',coordinates:[g[1],g[0]]};
  else if(g.lat!=null&&g.lng!=null&&!g.type)g={type:'Point',coordinates:[g.lng,g.lat]};
  const R=PL.rend;
  const add=(gj,isPt)=>{
   if(gj&&gj.type==='FeatureCollection'){gj.features.forEach(x=>add(x));return}
   const g0=gj.geometry||gj,t=g0&&g0.type;if(!t)return;
   if(t==='GeometryCollection'){(g0.geometries||[]).forEach(x=>add(x));return}
   const pt=t==='Point'||t==='MultiPoint',ln=t==='LineString'||t==='MultiLineString';
   const mk=(opt)=>L.geoJSON(g0,{renderer:R,interactive:false,pointToLayer:(f,ll)=>L.circleMarker(ll,Object.assign({renderer:R,interactive:false},opt)),style:()=>opt}).addTo(PL.grp);
   if(pt){
    const h=mk({radius:12,color:col,fillColor:col,fillOpacity:.5,weight:3,opacity:.8}),c=mk({radius:6,color:'#fff',fillColor:col,fillOpacity:1,weight:3,opacity:1});
    PL.list.push({k:'pt',h,c})
   }else{
    const h=mk({color:col,weight:8,opacity:.5,fillColor:col,fillOpacity:ln?0:.2,lineCap:'round',lineJoin:'round'}),
          c=mk({color:col,weight:3,opacity:1,fill:false,lineCap:'round',lineJoin:'round'});
    PL.list.push({k:ln?'ln':'pg',h,c})
   }};
  add(g);
  PL.t0=performance.now();PL.end=o.ms||7000;
  if(PL.list.length)PL.raf=requestAnimationFrame(plTick)
 }catch(e){}}

function geoPopEl(lat,lon,title,addr){
 const el=document.createElement('div');el.style.cssText='min-width:200px;font-size:13px;line-height:1.7';
 const h=document.createElement('div');h.className='gp-t';h.style.fontWeight='700';h.textContent=title||'';
 const a=document.createElement('div');a.className='gp-a';a.textContent=addr||'';
 const c=document.createElement('div');c.dir='ltr';c.style.cssText='font-size:12px;color:var(--mt)';
 let u={E:0,N:0};try{u=UTM.fwd(lat,lon)}catch(e){}
 c.textContent=lat.toFixed(6)+', '+lon.toFixed(6)+'  |  UTM '+Math.round(u.E)+' / '+Math.round(u.N);
 const row=document.createElement('div');row.style.cssText='display:flex;gap:6px;margin-top:6px';
 const mk=(t,fn)=>{const b=document.createElement('button');b.type='button';b.className='btn g';b.style.cssText='font-size:12px;padding:5px 8px';b.textContent=t;b.onclick=fn;row.appendChild(b)};
 mk('کپی مختصات',async()=>toast(await copyText(cpText(lat,lon))?'📋 کپی شد':'کپی ممکن نشد'));
 mk('هدف ناوبری',()=>{tgt=[lat,lon];if(tgtL){map.removeLayer(tgtL);tgtL=null}updNav();toast('هدف ناوبری تعیین شد (جستجو ← مختصات و ناوبری)',3500)});
 el.append(h,a,c,row);return el}
/* (نشانی‌یابی آنلاین حذف شد؛ نشانی دریافت نمی‌شود) */
function geoAddrInto(){}
function geoShow(it,typed){
 geoClear();
 if(it.geom)try{L.geoJSON(it.geom,{style:{color:'#e91e63',weight:6,opacity:.85,fillColor:'#e91e63',fillOpacity:.15},interactive:false}).addTo(geoHL)}catch(e){}
 const pe=geoPopEl(it.lat,it.lon,it.name,it.addr);if(typed)pe.querySelector('.gp-t').dataset.def='1';
 geoMk=L.marker([it.lat,it.lon]).addTo(map).bindPopup(pe,{maxWidth:300});
 try{if(it.bbox)map.fitBounds(it.bbox,{padding:[40,40],maxZoom:18});else map.setView([it.lat,it.lon],17)}catch(e){map.setView([it.lat,it.lon],17)}
 pulse(it.geom||[it.lat,it.lon],{color:'#e91e63'});
 setTimeout(()=>{if(geoMk)geoMk.openPopup()},350);
 if(typeof sheetPeek==='function')sheetPeek('sSearch',true);
 if(typed)geoAddrInto(pe,it.lat,it.lon,null,true)}
/* ---------- blinking beacon: stays until «حذف نشانگر» / a new position / 3 minutes ---------- */
const BC={g:L.layerGroup().addTo(map),t:0};
function bcnClear(){clearTimeout(BC.t);BC.g.clearLayers()}
function bcnShow(ll,o){
 o=o||{};bcnClear();const c=o.color||'#ff5722';
 const ic=L.divIcon({className:'',html:'<div class="bcn" style="--c:'+c+'"><b></b><i></i></div>',iconSize:[44,44],iconAnchor:[22,22]});
 L.marker(ll,{icon:ic,interactive:false,keyboard:false,zIndexOffset:2000}).addTo(BC.g);
 if(o.acc>0&&o.acc<2000)L.circle(ll,{radius:o.acc,color:c,weight:1,fillColor:c,fillOpacity:.08,interactive:false}).addTo(BC.g);
 BC.t=setTimeout(bcnClear,180000)}
$('fmt').onchange=()=>{const u=$('fmt').value==='utm';$('inLL').style.display=u?'none':'flex';$('inUTM').style.display=u?'flex':'none';updCoord()};
$('goBtn').onclick=()=>{
 let lat,lon;
 if($('fmt').value==='utm'){const E=+$('iE').value,N=+$('iN').value;
  if(!(E>100000&&E<900000&&N>3e6&&N<5e6))return toast('E یا N نامعتبر است (مثال گیلان: E≈300000–450000, N≈4040000–4180000)');
  ({lat,lon}=UTM.inv(E,N))}
 else{lat=parseFloat($('iLat').value);lon=parseFloat($('iLon').value);
  if(!(Math.abs(lat)<=90&&Math.abs(lon)<=180))return toast('عرض باید ±90 و طول ±180 باشد. ترتیب: عرض، سپس طول')}
 tgt=[lat,lon];if(tgtM)map.removeLayer(tgtM);if(tgtL)map.removeLayer(tgtL);
 const pe=geoPopEl(lat,lon,'نقطه‌ی هدف','');pe.querySelector('.gp-t').dataset.def='1';$('goAddr').textContent='';
  tgtM=L.marker(tgt).addTo(map).bindPopup(pe,{maxWidth:300}).openPopup();
  geoAddrInto(pe,lat,lon,r=>{$('goAddr').textContent=r?'نشانی: '+[r.title,r.addr].filter((x,i,l)=>x&&l.indexOf(x)===i).join(' — '):''});
 map.setView(tgt,Math.max(map.getZoom(),17));updNav();pulse(tgt,{color:'#ff5722'});
 bcnShow(tgt,{color:'#ff5722'});sheetPeek('sSearch',true);toast('نقطه با چراغ چشمک‌زن نمایش داده شد؛ برای بازگشت به فرم، نوار پایین را لمس کنید یا بالا بکشید',4500)};
$('clrBtn').onclick=()=>{bcnClear();[tgtM,tgtL].forEach(l=>l&&map.removeLayer(l));tgt=tgtM=tgtL=null;$('navInfo').textContent='';$('goAddr').textContent=''};
$('goMe').onclick=async()=>{
 toast('در حال دریافت موقعیت GPS ...',8000);
 const fx=await getFixNow();
 if(!fx)return toast('موقعیت GPS در دسترس نیست؛ GPS را روشن کنید و دوباره امتحان کنید',5000);
 const ll=[fx.lat,fx.lon];
 $('iLat').value=fx.lat.toFixed(6);$('iLon').value=fx.lon.toFixed(6);
 try{const u=UTM.fwd(fx.lat,fx.lon);$('iE').value=Math.round(u.E);$('iN').value=Math.round(u.N)}catch(e){}
 $('goAddr').textContent='محل فعلی شما'+(fx.acc?' (دقت GPS ±'+Math.round(fx.acc)+' متر)':'');
 map.setView(ll,Math.max(map.getZoom(),17));
 bcnShow(ll,{color:'#1a73e8',acc:fx.acc});
 sheetPeek('sSearch',true);
 toast('محل فعلی شما با چراغ چشمک‌زن نمایش داده شد؛ برای بازگشت به فرم، نوار پایین را لمس کنید یا بالا بکشید',4500)};
function updNav(){
 if(!tgt||!myPos)return;
 const a=turf.point([myPos[1],myPos[0]]),b=turf.point([tgt[1],tgt[0]]);
 const d=turf.distance(a,b,{units:'kilometers'}),br=(turf.bearing(a,b)+360)%360;
 $('navInfo').innerHTML=`فاصله تا هدف: <b>${d<1?(d*1000).toFixed(0)+' متر':d.toFixed(2)+' کیلومتر'}</b> — آزیموت: <b>${br.toFixed(0)}°</b>`;
 if(tgtL)map.removeLayer(tgtL);tgtL=L.polyline([myPos,tgt],{color:'#c0392b',dashArray:'6 6',weight:2}).addTo(map)}
