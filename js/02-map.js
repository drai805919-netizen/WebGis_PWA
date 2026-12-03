/* ---------- Map ---------- */
const map=L.map('map',{zoomControl:true,preferCanvas:true,renderer:L.canvas({padding:.3,tolerance:6})}).setView([37.28,49.58],9);
/* v22: popups are kept fully visible (below the top bar, above open panels / bottom bar) */
L.Popup.mergeOptions({autoPan:false});
function popupFit(pop){
 const el=pop&&pop._container;if(!el||!map.hasLayer(pop))return;
 const mr=map.getContainer().getBoundingClientRect(),r=el.getBoundingClientRect(),tb=document.getElementById('top');
 const top=Math.max(mr.top,tb?tb.getBoundingClientRect().bottom:0)+8;
 let bot=mr.bottom-8;
 (typeof sheets!=='undefined'?sheets:[]).forEach(id=>{const e=document.getElementById(id);if(e&&e.classList.contains('show')&&!e.classList.contains('peek')){const t=e.getBoundingClientRect().top;if(t>mr.top)bot=Math.min(bot,t-8)}});
 let dx=0,dy=0;
 if(r.top<top)dy=r.top-top;else if(r.bottom>bot)dy=r.bottom-bot;
 if(r.left<mr.left+8)dx=r.left-mr.left-8;else if(r.right>mr.right-8)dx=r.right-mr.right+8;
 if(dx||dy)map.panBy([dx,dy],{animate:true,duration:.25});
}
map.on('popupopen',e=>{setTimeout(()=>popupFit(e.popup),80);setTimeout(()=>popupFit(e.popup),700)});
L.control.scale({imperial:false}).addTo(map);
const ctl=L.control.layers({},{},{collapsed:true,position:'topright'}).addTo(map);
const FileCtl=L.Control.extend({options:{position:'topright'},onAdd(){
 const d=L.DomUtil.create('div','leaflet-bar loc-ctl file-ctl'),a=L.DomUtil.create('a','',d);a.id='bFile';a.href='#';a.title='باز کردن فایل';a.setAttribute('role','button');a.setAttribute('aria-label','باز کردن فایل');
 a.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/><path d="M12 16v-5M9.5 13.5 12 11l2.5 2.5"/></svg>';
 L.DomEvent.disableClickPropagation(d);L.DomEvent.on(a,'click',e=>{L.DomEvent.stop(e);$('file').click()});return d}});
new FileCtl().addTo(map);
const LocCtl=L.Control.extend({options:{position:'topright'},onAdd(){
 const d=L.DomUtil.create('div','leaflet-bar loc-ctl'),a=L.DomUtil.create('a','',d);a.id='bM';a.href='#';a.title='موقعیت من';a.setAttribute('role','button');a.setAttribute('aria-label','موقعیت من');
 a.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>';
 L.DomEvent.disableClickPropagation(d);return d}});
new LocCtl().addTo(map);
const RtCtl=L.Control.extend({options:{position:'topright'},onAdd(){const d=L.DomUtil.create('div','leaflet-bar loc-ctl rt-ctl');d.appendChild($('rtBtn'));L.DomEvent.disableClickPropagation(d);return d}});
new RtCtl().addTo(map);
const zmU=()=>{$('zm').textContent='زوم '+(Math.round(map.getZoom()*10)/10)};map.on('zoom zoomend',zmU);zmU();
function onOv(e,on){const L_=layers.find(l=>l.lyr===e.layer);if(L_&&L_.on!==on){L_.on=on;saveL(L_);renderList()}}
map.on('overlayadd',e=>onOv(e,true));map.on('overlayremove',e=>onOv(e,false));

/* ---------- Map-layer thumbnails: one tile of every map at the current view (browser / service-worker cache) ---------- */
const TH_PH='data:image/svg+xml;utf8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="#e8eaed"/><path d="M8 14l10-4 12 4 10-4v24l-10 4-12-4-10 4V14Z" fill="none" stroke="#9aa0a6" stroke-width="2.5" stroke-linejoin="round"/><path d="M18 10v24M30 14v24" stroke="#9aa0a6" stroke-width="2.5"/></svg>');
function bsThumbUrl(d){
 const c=map.getCenter(),mn=d.minZoom||0,mx=Math.min(d.maxZoom||19,18);
 const z=Math.max(mn,Math.min(mx,Math.round(map.getZoom())-1)),n=Math.pow(2,z),la=Math.max(-85.0511,Math.min(85.0511,c.lat))*Math.PI/180;
 let x=Math.floor((c.lng+180)/360*n),y=Math.floor((1-Math.log(Math.tan(la)+1/Math.cos(la))/Math.PI)/2*n);
 x=((x%n)+n)%n;y=Math.max(0,Math.min(n-1,y));
 if(d.type==='wms'){
  if(!d.layers)return null;
  const S=40075016.68557849,sz=S/n,x0=-S/2+x*sz,y1=S/2-y*sz,x1=x0+sz,y0=y1-sz,ver=d.version||'1.3.0',u=String(d.url),j=u.includes('?')?'&':'?';
  let bbox,crs;
  if(d.crs==='4326'){const lon=v=>v/(S/2)*180,lat=v=>Math.atan(Math.sinh(v/(S/2)*Math.PI))*180/Math.PI;crs='EPSG:4326';bbox=ver==='1.3.0'?[lat(y0),lon(x0),lat(y1),lon(x1)]:[lon(x0),lat(y0),lon(x1),lat(y1)]}
  else{crs='EPSG:3857';bbox=[x0,y0,x1,y1]}
  return u+j+'service=WMS&request=GetMap&version='+ver+'&layers='+encodeURIComponent(d.layers)+'&styles=&format='+encodeURIComponent(d.format||'image/png')+'&transparent='+(d.transparent!==false)+'&width=160&height=160&'+(ver==='1.3.0'?'crs':'srs')+'='+crs+'&bbox='+bbox.map(v=>+v.toFixed(6)).join(',')}
 const yy=d.tms?n-1-y:y;
 return String(d.url).replace(/\{z\}/g,z).replace(/\{x\}/g,x).replace(/\{y\}/g,yy).replace(/\{s\}/g,'a').replace(/\{r\}/g,'')}
function bsThumbSet(im,d){let u=null;try{u=bsThumbUrl(d)}catch(e){}if(!u){im.src=TH_PH;return}if(im.dataset.u!==u){im.dataset.u=u;im.src=u}}
function bsThumbEl(d){const im=new Image();im.className='bs-th';im.dataset.id=d.id;im.alt='';im.decoding='async';im.onerror=()=>{im.onerror=null;im.src=TH_PH};bsThumbSet(im,d);return im}
function bsThumbRefresh(){document.querySelectorAll('img.bs-th[data-id]').forEach(im=>{const d=baseList.find(x=>x.id===im.dataset.id);if(d)bsThumbSet(im,d)})}
{const _ai=L.Control.Layers.prototype._addItem;
 L.Control.Layers.prototype._addItem=function(obj){
  const label=_ai.call(this,obj);
  try{const id=Object.keys(baseL).find(k=>baseL[k]===obj.layer),d=id&&baseList.find(x=>x.id===id);
   if(d){const sp=label.querySelector('span'),nm=sp&&sp.querySelector('span');if(sp&&nm){sp.insertBefore(bsThumbEl(d),nm);nm.style.flex='1'}}}catch(e){}
  return label}}
let thT=0;
map.on('moveend',()=>{clearTimeout(thT);thT=setTimeout(()=>{if(document.querySelector('.leaflet-control-layers-expanded')||$('sLayers').classList.contains('show'))bsThumbRefresh()},700)});
ctl.getContainer().addEventListener('click',()=>setTimeout(bsThumbRefresh,80));

/* ---------- Base maps manager (XYZ), persistent, at least one base always kept ---------- */
const BASE_DEF=[
 {id:'osm',name:'نقشه OSM',type:'xyz',url:'https://tile.openstreetmap.org/{z}/{x}/{y}.png',maxZoom:19,attr:'© OpenStreetMap'},
 {id:'sat',name:'ماهواره Esri',type:'xyz',url:'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',maxZoom:19,attr:'Esri'},
 {id:'topo',name:'توپو OpenTopo',type:'xyz',url:'https://tile.opentopomap.org/{z}/{x}/{y}.png',maxZoom:17,attr:'OpenTopoMap'}];
const BS_PRE={
 gh:{type:'xyz',name:'Google Hybrid',url:'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',maxZoom:20},
 gs:{type:'xyz',name:'Google Satellite',url:'https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}',maxZoom:20},
 gr:{type:'xyz',name:'Google Roads',url:'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',maxZoom:20},
 gt:{type:'xyz',name:'Google Terrain',url:'https://mt1.google.com/vt/lyrs=p&x={x}&y={y}&z={z}',maxZoom:20},
 es:{type:'xyz',name:'Esri Street',url:'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',maxZoom:19},
 cl:{type:'xyz',name:'Carto Light',url:'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',maxZoom:19}};
let baseList=[],baseL={};
const bsLS={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
function bsLoad(){try{const a=JSON.parse(bsLS.get('webgis_bases'));if(Array.isArray(a)&&a.some(x=>x&&x.id&&x.url&&!x.overlay))return a.filter(x=>x&&x.id&&x.url&&x.name&&x.type!=='wms')}catch(e){}return JSON.parse(JSON.stringify(BASE_DEF))}
const bsSave=()=>bsLS.set('webgis_bases',JSON.stringify(baseList));
function bsMake(d){
 let l;
 l=L.tileLayer(d.url,{minZoom:d.minZoom||0,tms:!!d.tms,maxZoom:d.maxZoom||19,attribution:d.attr||'',subdomains:'abc',zIndex:d.overlay?5:1});
 if(!BASE_DEF.some(x=>x.id===d.id)){let n=0,w=false;l.on('tileerror',()=>{if(++n>=6&&!w&&navigator.onLine){w=true;toast('«'+d.name+'» بارگذاری نمی‌شود؛ آدرس، نام لایه، دسترسی شبکه یا HTTPS را بررسی کنید',7000)}});l.on('tileload',()=>{n=0})}
 return l}
function bsAttach(d){const l=baseL[d.id]=bsMake(d);d.overlay?ctl.addOverlay(l,d.name):ctl.addBaseLayer(l,d.name);return l}
function bsDetachAll(){Object.keys(baseL).forEach(k=>{try{map.removeLayer(baseL[k]);ctl.removeLayer(baseL[k])}catch(e){}});baseL={}}
function bsReload(){
 bsDetachAll();baseList=bsLoad();baseList.forEach(bsAttach);
 const act=bsLS.get('webgis_base_active'),bs=baseList.filter(x=>!x.overlay),first=bs.find(x=>x.id===act)||bs[0];
 if(first)map.addLayer(baseL[first.id]);
 baseList.filter(x=>x.overlay&&x.on!==false).forEach(x=>map.addLayer(baseL[x.id]))}
function bsActivate(id){
 baseList.filter(x=>!x.overlay&&x.id!==id).forEach(x=>{if(map.hasLayer(baseL[x.id]))map.removeLayer(baseL[x.id])});
 if(!map.hasLayer(baseL[id]))map.addLayer(baseL[id]);bsLS.set('webgis_base_active',id)}
map.on('baselayerchange',e=>{const id=Object.keys(baseL).find(k=>baseL[k]===e.layer);if(id){bsLS.set('webgis_base_active',id);bsRender()}});
map.on('overlayadd overlayremove',e=>{const id=Object.keys(baseL).find(k=>baseL[k]===e.layer),d=baseList.find(x=>x.id===id);if(d){d.on=e.type==='overlayadd';bsSave();bsRender()}});
async function bsDel(id){
 const d=baseList.find(x=>x.id===id);if(!d)return;
 if(!d.overlay&&baseList.filter(x=>!x.overlay).length<=1)return toast('حداقل یک نقشه پایه باید باقی بماند؛ ابتدا نقشه دیگری اضافه کنید',5000);
 if(!await dlg('نقشه «'+d.name+'» حذف شود؟'))return;
 const wasOn=map.hasLayer(baseL[id]);
 try{map.removeLayer(baseL[id]);ctl.removeLayer(baseL[id])}catch(e){}
 delete baseL[id];baseList=baseList.filter(x=>x.id!==id);bsSave();
 if(!d.overlay&&wasOn){const n=baseList.find(x=>!x.overlay);if(n)bsActivate(n.id)}
 bsRender();toast('نقشه حذف شد')}
function bsRender(){
 const el=$('bsList');if(!el)return;el.innerHTML='';
 const nb=baseList.filter(x=>!x.overlay).length;
 baseList.forEach(d=>{
  const r=document.createElement('div');r.className='lay';r.style.cssText='display:flex;align-items:center;gap:8px';
  const on=map.hasLayer(baseL[d.id]);
  r.innerHTML=`<input type="${d.overlay?'checkbox':'radio'}" name="bsAct" ${on?'checked':''} style="width:22px;height:22px;flex:none"><span style="flex:1"><b>${esc(d.name)}</b><br><span style="font-size:11px;color:#666">${d.type==='wms'?'WMS':'XYZ'}${d.overlay?' — پوشش شفاف':''}${d.tms?' — TMS':''}${d.server?' — از سرور':''}</span></span><button class="btn r" style="padding:6px 10px;font-size:12px" ${(!d.overlay&&nb<=1)?'disabled title="حداقل یک نقشه پایه"':''}>حذف</button>`;
  {const im=bsThumbEl(d);im.onclick=()=>r.querySelector('input').click();r.insertBefore(im,r.querySelector('span'))}
  r.querySelector('input').onchange=e=>{d.overlay?(e.target.checked?map.addLayer(baseL[d.id]):map.removeLayer(baseL[d.id])):bsActivate(d.id);bsRender()};
  r.querySelector('button').onclick=()=>bsDel(d.id);
  el.appendChild(r)})}
/* --- add-map form --- */
const bsUrlOk=u=>/^https?:\/\//i.test(u)||(!!u&&!/^[a-z][a-z0-9+.\-]*:/i.test(u));
function bsForm(){}
$('bsPre').onchange=()=>{const p=BS_PRE[$('bsPre').value];if(!p)return;$('bsTms').checked=!!p.tms;$('bsMin').value=p.minZoom||0;$('bsName').value=p.name;$('bsUrl').value=p.url;$('bsZoom').value=p.maxZoom||19};
$('bsAdd').onclick=()=>{openSheet('sBase')};
$('bsCancel').onclick=()=>{openSheet('sBase')};
$('bsOk').onclick=()=>{
 const name=$('bsName').value.trim(),url=$('bsUrl').value.trim();
 if(!name)return toast('نام نقشه را بنویسید');
 if(!bsUrlOk(url))return toast('آدرس باید با http:// یا https:// شروع شود');
 if(location.protocol==='https:'&&/^http:\/\//i.test(url))return toast('این برنامه روی HTTPS است و مرورگر آدرس HTTP را مسدود می‌کند؛ از آدرس HTTPS استفاده کنید',9000);
 if(!(/\{z\}/.test(url)&&/\{x\}/.test(url)&&/\{-?y\}/.test(url)))return toast('آدرس XYZ باید شامل {z} و {x} و {y} باشد');
 const d={id:'c'+Date.now().toString(36),name,type:'xyz',url,tms:$('bsTms').checked,maxZoom:Math.max(1,Math.min(24,+$('bsZoom').value||19)),minZoom:Math.max(0,Math.min(20,+$('bsMin').value||0))};
 d.attr=/google/i.test(url)?'Map data © Google':'';
 baseList.push(d);bsAttach(d);bsSave();bsActivate(d.id);
 openSheet('sBase');toast('نقشه «'+name+'» افزوده و فعال شد',4000)};
$('bsReset').onclick=async()=>{if(!await dlg('فهرست نقشه‌های پایه به حالت اولیه برگردد؟ نقشه‌های افزوده‌شده حذف می‌شوند.'))return;bsLS.set('webgis_bases',JSON.stringify(BASE_DEF));bsLS.set('webgis_base_active','osm');bsReload();bsRender();toast('بازنشانی شد')};
bsReload();
