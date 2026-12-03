/* ---------- Offline map packs (download tiles of the current view into Cache Storage) ---------- */
const OFF_CACHE='webgis-offline-v1',PUB_HOST=/(openstreetmap\.org|arcgisonline\.com|opentopomap\.org|google\.com|googleapis\.com|gstatic\.com|cartocdn\.com)/i;
let ofStopF=false,ofBusy=false;
const ofVisible=()=>baseList.filter(d=>baseL[d.id]&&map.hasLayer(baseL[d.id]));
const ofAbs=u=>{try{return new URL(u,location.href)}catch(e){return null}};
const ofPublic=d=>d.type==='xyz'||d.type==='wms'?PUB_HOST.test((ofAbs(d.url)||{}).hostname||''):false;
function tileUrlFor(d,l,x,y,z){
 if(d.type==='wms'){const c=L.point(x,y);c.z=z;return new URL(l.getTileUrl(c),location.href).href}
 const n=Math.pow(2,z),yy=d.tms?n-1-y:y,s='abc'[Math.abs(x+y)%3];
 return new URL(d.url.replace(/\{s\}/g,s).replace(/\{x\}/g,x).replace(/\{-y\}/g,n-1-y).replace(/\{y\}/g,yy).replace(/\{z\}/g,z).replace(/\{r\}/g,''),location.href).href}
function ofRange(l,b,z){
 const ts=(l.getTileSize&&l.getTileSize().x)||256,n=Math.pow(2,z),nw=map.project(b.getNorthWest(),z),se=map.project(b.getSouthEast(),z),cl=v=>Math.max(0,Math.min(n-1,v));
 return{x0:cl(Math.floor(nw.x/ts)),x1:cl(Math.floor(se.x/ts)),y0:cl(Math.floor(nw.y/ts)),y1:cl(Math.floor(se.y/ts))}}
async function ofStat(){
 let h='';
 try{const k=await caches.open(OFF_CACHE),n=(await k.keys()).length;h=`تایل‌های ذخیره‌شده برای آفلاین: <b>${n.toLocaleString('fa-IR')}</b>`}catch(e){h='Cache Storage در دسترس نیست (HTTPS لازم است)'}
 try{const e=await navigator.storage.estimate();h+=` | کل فضای مصرفی: <b>${(e.usage/1048576).toFixed(0)} MB</b> از ${(e.quota/1048576).toFixed(0)} MB`}catch(_){}
 $('ofStat').innerHTML=h}
function ofInit(){
 const v=ofVisible(),el=$('ofLayers');el.innerHTML=v.length?'':'<div style="color:#a5281b;font-size:13px">هیچ نقشه‌ای روی نقشه روشن نیست.</div>';
 v.forEach(d=>{const lb=document.createElement('label');lb.style.cssText='display:block;font-size:13px;margin:2px 0';lb.innerHTML=`<input type="checkbox" data-id="${esc(d.id)}" checked> ${esc(d.name)} <span style="color:#888;font-size:11px">(${d.type==='wms'?'WMS':'XYZ'}${ofPublic(d)?' — سرویس عمومی':''})</span>`;el.appendChild(lb)});
 const z=Math.round(map.getZoom()),mx=Math.max(...v.map(d=>d.maxZoom||19),19);
 $('ofZ0').value=z;$('ofZ1').value=Math.min(z+3,mx);$('ofEst').textContent='';$('ofTxt').textContent='';$('ofBar').value=0;ofStat()}
function ofSel(){return[...$('ofLayers').querySelectorAll('input:checked')].map(i=>baseList.find(d=>d.id===i.dataset.id)).filter(d=>d&&baseL[d.id])}
function ofPlan(){
 const sel=ofSel();if(!sel.length)return null;
 let z0=Math.round(+$('ofZ0').value),z1=Math.round(+$('ofZ1').value);
 if(!(z0>=0&&z1>=z0))return{err:'بازه‌ی زوم نامعتبر است'};
 let b=map.getBounds();if($('ofPad').checked)b=b.pad(.2);
 const items=[];let total=0,pub=false;
 sel.forEach(d=>{const l=baseL[d.id],a=Math.max(z0,d.minZoom||0),e=Math.min(z1,d.maxZoom||19);let n=0;
  for(let z=a;z<=e;z++){const r=ofRange(l,b,z);n+=(r.x1-r.x0+1)*(r.y1-r.y0+1)}
  items.push({d,l,a,e,n,b});total+=n;if(ofPublic(d))pub=true});
 const cap=pub?500:40000;
 return{items,total,cap,pub,err:total>cap?(pub?`برای سرویس‌های عمومی (OSM/Esri/Google/…) دانلود انبوه طبق شرایط استفاده مجاز نیست؛ حداکثر ${cap} تایل. یا از فایل MBTiles محلی استفاده کنید.`:`تعداد تایل (${total.toLocaleString('fa-IR')}) از سقف ${cap.toLocaleString('fa-IR')} بیشتر است؛ بازه‌ی زوم یا محدوده را کوچک‌تر کنید.`):null}}
$('ofCalc').onclick=()=>{
 const p=ofPlan();if(!p)return toast('یک نقشه را انتخاب کنید');
 if(p.err&&!p.items){$('ofEst').innerHTML='<span style="color:#a5281b">'+p.err+'</span>';return}
 $('ofEst').innerHTML=`تعداد تایل: <b>${p.total.toLocaleString('fa-IR')}</b> | حجم تقریبی: <b>${(p.total*30/1024).toFixed(0)} MB</b> (حدود ۳۰ KB هر تایل)`+(p.err?`<br><span style="color:#a5281b">${p.err}</span>`:'')};
$('ofGo').onclick=async()=>{
 if(ofBusy)return;const p=ofPlan();if(!p)return toast('یک نقشه را انتخاب کنید');
 if(p.err){$('ofEst').innerHTML='<span style="color:#a5281b">'+p.err+'</span>';return}
 if(!('caches' in window))return toast('Cache Storage در دسترس نیست؛ برنامه باید روی HTTPS (یا localhost) باز شود',7000);
 if(!await dlg(`${p.total.toLocaleString('fa-IR')} تایل (حدود ${(p.total*30/1024).toFixed(0)} MB) دانلود و ذخیره شود؟`))return;
 const urls=[];
 p.items.forEach(it=>{for(let z=it.a;z<=it.e;z++){const r=ofRange(it.l,it.b,z);for(let x=r.x0;x<=r.x1;x++)for(let y=r.y0;y<=r.y1;y++)urls.push(tileUrlFor(it.d,it.l,x,y,z))}});
 ofBusy=true;ofStopF=false;$('ofGo').style.display='none';$('ofStop').style.display='';$('ofBar').max=urls.length;$('ofBar').value=0;
 try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(_){}
 const cache=await caches.open(OFF_CACHE);let i=0,done=0,fail=0,skip=0,bytes=0,quota=false;
 const upd=()=>{$('ofBar').value=done;$('ofTxt').textContent=`${done.toLocaleString('fa-IR')} / ${urls.length.toLocaleString('fa-IR')} | ${(bytes/1048576).toFixed(1)} MB | رد شده: ${skip} | ناموفق: ${fail}`};
 const worker=async()=>{
  while(!ofStopF&&i<urls.length){
   const u=urls[i++];
   try{
    if(await cache.match(u))skip++;
    else{let ok=false;
     for(let a=0;a<2&&!ok&&!ofStopF;a++){
      try{const r=await fetch(u,{cache:'no-store',mode:new URL(u).origin===location.origin?'same-origin':'cors'}),ct=r.headers.get('content-type')||'';
       if(r.ok&&/^image\//i.test(ct)){const bl=await r.blob();await cache.put(u,new Response(bl,{headers:{'Content-Type':ct}}));bytes+=bl.size;ok=true}else if(r.ok)break}
      catch(e){if(e&&e.name==='QuotaExceededError'){quota=true;ofStopF=true}}}
     if(!ok)fail++}}
   catch(e){fail++}
   done++;if(done%8===0||done===urls.length)upd();
   if(done>=16&&fail>=done-skip&&fail>0){ofStopF=true}}};
 await Promise.all(Array.from({length:6},worker));upd();
 ofBusy=false;$('ofGo').style.display='';$('ofStop').style.display='none';ofStat();
 const allFail=fail>0&&fail>=done-skip;
 toast(quota?'فضای ذخیره‌سازی پر شد؛ دانلود متوقف شد':allFail?'دانلود ناموفق بود: سرور تایل در دسترس نیست یا CORS مجاز نیست':ofStopF&&done<urls.length?'دانلود متوقف شد':`ذخیره شد: ${(done-fail).toLocaleString('fa-IR')} تایل`,8000)};
$('ofStop').onclick=()=>{ofStopF=true};
$('ofClear').onclick=async()=>{if(ofBusy)return toast('ابتدا دانلود را متوقف کنید');if(!await dlg('همه نقشه‌های ذخیره‌شده برای آفلاین پاک شود؟'))return;try{await caches.delete(OFF_CACHE);toast('پاک شد')}catch(e){toast('پاک کردن ممکن نشد')}ofStat()};
$('bsOff').onclick=()=>openSheet('sOffline');
