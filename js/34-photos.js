/* ---------- Photo store: photos live in their own IndexedDB store; features keep only a link ("photo:<id>") ---------- */
function dataUrlToBlob(d){const i=d.indexOf(','),m=/^data:([^;,]+)/.exec(d),bin=atob(d.slice(i+1)),u=new Uint8Array(bin.length);for(let k=0;k<bin.length;k++)u[k]=bin.charCodeAt(k);return new Blob([u],{type:m?m[1]:'image/jpeg'})}
const blobToDataUrl=b=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(b)});
const PH={
 urls:new Map(),
 isRef:v=>typeof v==='string'&&v.startsWith('photo:'),
 newId:()=>'p'+Date.now().toString(36)+Math.random().toString(36).slice(2,8),
 async put(d,idIn){
  if(PH.isRef(d))return d;
  const id=idIn||PH.newId(),blob=dataUrlToBlob(d);
  let ok=await DB.st('photos','readwrite',s=>s.put({id,blob,mime:blob.type,size:blob.size,t:Date.now()}));
  if(ok===null)ok=await DB.st('photos','readwrite',s=>s.put({id,data:d,mime:blob.type,size:blob.size,t:Date.now()}));
  if(ok===null)throw new Error('ذخیره عکس در مخزن عکس ممکن نشد (فضای ذخیره‌سازی پر است؟)');
  return 'photo:'+id},
 rec(ref){return DB.st('photos','readonly',s=>s.get(String(ref).slice(6)))},
 async src(ref){
  if(PH.urls.has(ref))return PH.urls.get(ref);
  const r=await PH.rec(ref);if(!r)return null;
  const u=r.blob?URL.createObjectURL(r.blob):r.data;PH.urls.set(ref,u);return u},
 async dataUrl(ref){const r=await PH.rec(ref);if(!r)return null;return r.blob?await blobToDataUrl(r.blob):r.data},
 /* copy of a FeatureCollection with links replaced by embedded images (for export) */
 async inlineGeo(geo){
  let any=false;
  const fs=await Promise.all(geo.features.map(async f=>{
   const p=f.properties;if(!p)return f;let np=null;
   for(const k in p)if(PH.isRef(p[k])){if(!np)np=Object.assign({},p);np[k]=(await PH.dataUrl(p[k]))||'';any=true}
   return np?{type:'Feature',properties:np,geometry:f.geometry}:f}));
  return any?{type:'FeatureCollection',features:fs}:geo},
 /* move embedded images (data URIs) of a FeatureCollection into the photo store */
 async migGeo(geo){let n=0;for(const f of geo.features){const p=f.properties;if(!p)continue;for(const k in p)if(typeof p[k]==='string'&&DATA_IMG.test(p[k])){p[k]=await PH.put(p[k]);n++}}return n},
 async migAll(){let tot=0;for(const L_ of layers){const n=await PH.migGeo(L_.geo);if(n){tot+=n;saveL(L_)}}return tot},
 usedIds(){
  const s=new Set();
  layers.forEach(L_=>L_.geo.features.forEach(f=>{const p=f.properties;if(p)for(const k in p)if(PH.isRef(p[k]))s.add(p[k].slice(6))}));
  if(typeof TK!=='undefined')TK.obs.forEach(o=>{if(o.photo)s.add(o.photo.slice(6))});
  return s},
 stats(){return new Promise(res=>{let n=0,b=0;try{const q=DB.db.transaction('photos').objectStore('photos').openCursor();q.onsuccess=()=>{const c=q.result;if(c){n++;b+=c.value.size||0;c.continue()}else res({n,bytes:b})};q.onerror=()=>res({n,bytes:b})}catch(e){res({n:0,bytes:0})}})},
 async gc(){
  const used=PH.usedIds(),keys=(await DB.st('photos','readonly',s=>s.getAllKeys()))||[];let n=0;
  for(const id of keys)if(!used.has(id)){await DB.st('photos','readwrite',s=>s.delete(id));const u=PH.urls.get('photo:'+id);if(u&&String(u).startsWith('blob:'))URL.revokeObjectURL(u);PH.urls.delete('photo:'+id);n++}
  return n}};
$('bkGc').onclick=async()=>{
 if(!await dlg('عکس‌هایی که به هیچ عارضه‌ای وصل نیستند پاک شوند؟ (قابل بازگشت نیست؛ ابتدا پشتیبان بگیرید)'))return;
 try{const n=await PH.gc();toast(n?n+' عکس بی‌مصرف پاک شد':'عکس بی‌مصرفی وجود نداشت',4000)}catch(e){toast('پاکسازی ممکن نشد: '+e.message,5000)}
 bkInfo()};

/* ---------- Full-screen photo viewer (stays inside the app; Back button / ✕ returns to the map) ---------- */
const pv={list:[],i:0,cap:'',open:false,s:1,x:0,y:0,base:1,ptr:new Map(),d0:0,s0:1,lastTap:0};
function pvApply(){$('pvImg').style.transform=`translate(${pv.x}px,${pv.y}px) scale(${pv.s})`}
function pvFit(){
 const im=$('pvImg'),b=$('pvBox'),W=b.clientWidth,H=b.clientHeight,w=im.naturalWidth||1,h=im.naturalHeight||1;
 pv.base=Math.min(W/w,H/h);pv.s=pv.base;pv.x=(W-w*pv.s)/2;pv.y=(H-h*pv.s)/2;pvApply()}
async function pvLoad(){
 const v=pv.list[pv.i],im=$('pvImg');
 $('pvN').textContent=pv.list.length>1?(pv.i+1)+' / '+pv.list.length:'';
 $('pvCap').textContent=pv.cap||'';
 $('pvPrev').style.display=$('pvNext').style.display=pv.list.length>1?'':'none';
 im.style.visibility='hidden';
 const src=PH.isRef(v)?await PH.src(v):v;
 if(!src){toast('عکس در مخزن پیدا نشد',4000);return}
 im.onload=()=>{pvFit();im.style.visibility='visible'};im.src=src}
function pvOpen(list,i,cap){
 if(!list||!list.length)return;
 pv.list=list;pv.i=i||0;pv.cap=cap||'';pv.open=true;
 $('pv').style.display='block';
 hsPush('pv')
 pvLoad()}
function pvHide(){pv.open=false;$('pv').style.display='none';$('pvImg').removeAttribute('src');pv.ptr.clear()}
function pvClose(){
 if(!pv.open)return;
 pvHide();hsPop('pv')}
document.addEventListener('keydown',e=>{if(pv.open&&e.key==='Escape')pvClose()});
$('pvX').onclick=pvClose;
$('pvPrev').onclick=()=>{pv.i=(pv.i-1+pv.list.length)%pv.list.length;pvLoad()};
$('pvNext').onclick=()=>{pv.i=(pv.i+1)%pv.list.length;pvLoad()};
{const box=$('pvBox'),dist=()=>{const a=[...pv.ptr.values()];return Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)};
 const zoomAt=(cx,cy,ns)=>{ns=Math.max(pv.base*.9,Math.min(pv.base*8,ns));const k=ns/pv.s;pv.x=cx-(cx-pv.x)*k;pv.y=cy-(cy-pv.y)*k;pv.s=ns;pvApply()};
 const rel=e=>{const r=box.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
 box.addEventListener('pointerdown',e=>{box.setPointerCapture(e.pointerId);pv.ptr.set(e.pointerId,{x:e.clientX,y:e.clientY,px:e.clientX,py:e.clientY});
  if(pv.ptr.size===2){pv.d0=dist();pv.s0=pv.s}
  const t=Date.now();if(pv.ptr.size===1&&t-pv.lastTap<300){const p=rel(e);zoomAt(p.x,p.y,pv.s>pv.base*1.2?pv.base:pv.base*2.5);pv.lastTap=0}else pv.lastTap=t});
 box.addEventListener('pointermove',e=>{
  const p=pv.ptr.get(e.pointerId);if(!p)return;
  const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
  if(pv.ptr.size===2){const a=[...pv.ptr.values()],r=box.getBoundingClientRect();zoomAt((a[0].x+a[1].x)/2-r.left,(a[0].y+a[1].y)/2-r.top,pv.s0*dist()/pv.d0)}
  else if(pv.ptr.size===1&&pv.s>pv.base*1.02){pv.x+=dx;pv.y+=dy;pvApply()}});
 const up=e=>{pv.ptr.delete(e.pointerId);if(pv.ptr.size===1){const a=[...pv.ptr.values()][0];a.px=a.x;a.py=a.y}};
 box.addEventListener('pointerup',up);box.addEventListener('pointercancel',up);
 box.addEventListener('wheel',e=>{e.preventDefault();const p=rel(e);zoomAt(p.x,p.y,pv.s*(e.deltaY<0?1.2:1/1.2))},{passive:false});
 addEventListener('resize',()=>{if(pv.open)pvFit()})}
$('mThumb').onclick=()=>{if(typeof mPhoto!=='undefined'&&mPhoto)pvOpen([mPhoto],0,'عکس نشانگر')};
