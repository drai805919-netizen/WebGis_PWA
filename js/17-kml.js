/* ---------- KML / attribute helpers: unwrap MultiGeometry, split "key : value" text into columns, keep KML style colors ---------- */
function mergeGeoms(gs){
 const flat=[],w=g=>{if(!g)return;if(g.type==='GeometryCollection')g.geometries.forEach(w);else flat.push(g)};
 gs.forEach(w);
 if(!flat.length)return null;
 if(flat.length===1)return flat[0];
 const fam=t=>t.replace('Multi',''),f0=fam(flat[0].type);
 if(flat.every(g=>fam(g.type)===f0)){
  const co=[];flat.forEach(g=>{if(/^Multi/.test(g.type))g.coordinates.forEach(c=>co.push(c));else co.push(g.coordinates)});
  return{type:'Multi'+f0,coordinates:co}}
 return{type:'GeometryCollection',geometries:flat}}
/* GeometryCollection with one member (or members of one type) -> plain geometry; returns number of changed features */
function normGC(geo){let n=0;(geo.features||[]).forEach(f=>{const g=f&&f.geometry;if(g&&g.type==='GeometryCollection'){const m=mergeGeoms([g]);if(m&&m!==g){f.geometry=m;n++}}});return n}
/* "line_number : 109\nsize : 2"  ->  {line_number:'109', size:'2'}  (every non-empty line must be key : value, at least 2 lines) */
function kvLines(text){
 const ls=String(text==null?'':text).split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 if(ls.length<2||ls.length>40)return null;
 const out={};
 for(const l of ls){const m=/^([^:：=<>]{1,40}?)\s*[:：]\s*(.*)$/.exec(l);if(!m||!m[1].trim())return null;out[m[1].trim()]=m[2].trim()}
 return Object.keys(out).length>=2?out:null}
/* Google-Earth style HTML description: <tr><td>key</td><td>value</td></tr> */
function kvHtml(text){
 const s=String(text==null?'':text);if(!/<t[dh]/i.test(s))return null;
 const out={},re=/<tr[^>]*>\s*<t[dh][^>]*>([\s\S]*?)<\/t[dh]>\s*<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;let m,n=0;
 const clean=x=>x.replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').trim();
 while((m=re.exec(s))&&n<60){const k=clean(m[1]);if(k&&k.length<=40){out[k]=clean(m[2]);n++}}
 return n?out:null}
const kvVal=v=>/^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(v)?Number(v):v;
/* adds the parsed columns to props without overwriting existing ones; returns the number of new columns */
function kvAdd(props,kv){let n=0;if(!kv)return 0;for(const k in kv){if(!Object.prototype.hasOwnProperty.call(props,k)){props[k]=kvVal(kv[k]);n++}}return n}
const kmlHex=c=>{c=String(c||'').trim();if(!/^[0-9a-fA-F]{6}$|^[0-9a-fA-F]{8}$/.test(c))return null;const b=c.slice(-6);return('#'+b.slice(4,6)+b.slice(2,4)+b.slice(0,2)).toLowerCase()};
/* fields whose text parses as "key : value" lines (sampled) -> [{field, keys}] */
function kvFields(L_){
 const res={},fs=L_.geo.features,n=Math.min(fs.length,60);
 for(let i=0;i<n;i++){const p=fs[i]&&fs[i].properties;if(!p)continue;for(const k in p){if(typeof p[k]!=='string'||p[k].length>600||UKEYS.includes(k))continue;const kv=kvLines(p[k])||kvHtml(p[k]);if(kv){res[k]=res[k]||{field:k,keys:new Set()};Object.keys(kv).forEach(x=>res[k].keys.add(x))}}}
 return Object.values(res).map(x=>({field:x.field,keys:[...x.keys]}))}
function kvSplit(L_,field){
 let cols=new Set(),rows=0;
 L_.geo.features.forEach(f=>{const p=f.properties;if(!p||typeof p[field]!=='string')return;const kv=kvLines(p[field])||kvHtml(p[field]);if(!kv)return;rows++;Object.keys(kv).forEach(k=>{if(!Object.prototype.hasOwnProperty.call(p,k)){p[k]=kvVal(kv[k]);cols.add(k)}})});
 return{rows,cols:[...cols]}}
/* row of buttons that split "key : value" text columns into real columns (used in the symbology and label panels) */
function kvRow(L_,refresh){
 const fs=kvFields(L_);if(!fs.length)return null;
 const r=document.createElement('div');r.className='row';
 fs.forEach(x=>{
  const b=document.createElement('button');b.type='button';b.className='btn g';b.style.fontSize='12px';
  b.textContent='تفکیک «'+x.field+'» به ستون‌ها ('+x.keys.slice(0,4).join('، ')+')';
  b.onclick=async()=>{
   if(!await dlg('متن ستون «'+x.field+'» به ستون‌های جدا ('+x.keys.join('، ')+') تفکیک می‌شود و برای همه‌ی عارضه‌ها به جدول مشخصات اضافه می‌شود (ستون اصلی می‌ماند). ادامه؟'))return;
   const q=kvSplit(L_,x.field);saveL(L_);if(L_.labL)L_.labL.invalidate();
   toast(q.cols.length?q.cols.length+' ستون ساخته شد: '+q.cols.join('، '):'ستون جدیدی ساخته نشد (ستون‌ها از قبل وجود داشتند)',6000);refresh()};
  r.appendChild(b)});
 return r}

function rebuild(L_){L_.lyr.clearLayers();L_.lyr.addData(L_.geo);if(L_.labL)L_.labL.invalidate();saveL(L_);renderList()}
/* محدوده‌ی شناسایی و خط مبدأ همیشه خط‌چین و بدون رنگ داخلی نمایش داده می‌شوند */
const isZoneF=f=>{const n=f&&f.properties&&f.properties['نوع'];return n==='محدوده شناسایی'||n==='خط مبدأ'||n==='محدوده شمارش'};
function mkLayer(name,geo,user,sv){
 const id=sv?sv.id:++lid;
 const L_={id,name,geo,color:sv?sv.color:(user?'#c0392b':colors[(id-1)%colors.length]),icon:sv?sv.icon:(user?'pin':'circle'),on:sv?sv.on!==false:true,user:!!user,res:!!(sv&&sv.res)};
 L_.fill=!(sv&&sv.fill===false);L_.dash=!!(sv&&sv.dash);
 L_.sym=sv&&sv.sym?cleanSym(sv.sym):null;
 L_.lab=sv&&sv.lab?cleanLab(sv.lab):null;
 L_.lyr=L.geoJSON(geo,{
  filter:f=>!symHidden(L_,f),
  style:f=>{const z=isZoneF(f);return{color:symColor(L_,f)||L_.color,weight:3,fillOpacity:(L_.fill!==false&&!z)?.25:0,dashArray:(L_.dash||z)?'9 7':null}},
  onEachFeature:(f,l)=>{const mark=g=>{if(g&&g.eachLayer)g.eachLayer(c=>mark(c));else if(g){g._wgTop=l;g._wgFeature=f}};mark(l)},
  pointToLayer:(f,ll)=>{
   const col=symColor(L_,f)||L_.color;
   const m=L_.icon==='circle'?L.circleMarker(ll,{radius:user?8:7,color:'#fff',weight:2,fillColor:col,fillOpacity:.95}):new IconMarker(ll,{iconKey:L_.icon,fillColor:col});
   if(user&&f.properties&&f.properties['نام'])m.bindTooltip(esc(f.properties['نام']),{permanent:true,direction:'top',offset:[0,-2]});return m}});
 /* popups are bound lazily on first tap (thousands of pre-built popups slowed loading) */
 L_.lyr.on('click',e=>{const c=e.layer,top=c&&(c.feature?c:c._wgTop),f=(c&&(c.feature||c._wgFeature))||(top&&(top.feature||top._wgFeature));if(!c||!f)return;if(!(c.getPopup&&c.getPopup()))c.bindPopup(()=>popEl(L_,f));if(c.openPopup)c.openPopup(e.latlng)});
 L_.lyr.on('add',()=>{if(L_.lab&&L_.lab.on){L_.labL=L_.labL||new LabelLayer(L_);L_.labL.addTo(map)}});
 L_.lyr.on('remove',()=>{if(L_.labL&&map.hasLayer(L_.labL))map.removeLayer(L_.labL)});
 layers.push(L_);ctl.addOverlay(L_.lyr,esc(name));if(L_.on)L_.lyr.addTo(map);
 return L_}
function addLayer(name,geo){
 normGC(geo);const L_=mkLayer(name,geo,false);saveL(L_);
 try{map.fitBounds(L_.lyr.getBounds(),{padding:[30,30]})}catch(e){}
 renderList();PH.migGeo(geo).then(n=>{if(n)saveL(L_)}).catch(()=>{});const vc=vcount(geo);toast(`«${name}» بارگذاری شد: ${geo.features.length} عارضه، ${vc.toLocaleString('en')} رأس`+(vc>400000?' — لایه سنگین است؛ در صورت کندی داده‌ی ساده‌شده بارگذاری کنید':''),vc>400000?7000:3000)}
function stats(geo){let p=0,l=0,a=0;turf.flattenEach(geo,f=>{const t=f.geometry.type;if(t==='Point')p++;else if(t==='LineString')l++;else a++});return{p,l,a}}
/* v22: zoom to a layer (bbox from data, keeps the extent visible above the open panel) */
function zoomLayer(L_){
 let b=null;
 try{const bb=turf.bbox(L_.geo);if(bb.length>=4&&bb.slice(0,4).every(Number.isFinite))b=L.latLngBounds([bb[1],bb[0]],[bb[3],bb[2]])}catch(e){}
 if(!b||!b.isValid()){try{b=L_.lyr.getBounds()}catch(e){}}
 if(!b||!b.isValid())return toast('این لایه عارضه‌ای برای نمایش ندارد');
 map.invalidateSize();map.closePopup();
 const sh=$('layList').closest('.sheet'),mr=map.getContainer().getBoundingClientRect();
 let pb=30;
 if(sh&&sh.classList.contains('show')&&!sh.classList.contains('peek')){const r=sh.getBoundingClientRect();pb=Math.max(30,Math.round(mr.bottom-r.top)+20)}
 if(pb>mr.height*.7){const sid=sh&&sh.id;if(sid&&typeof sheetPeek==='function')sheetPeek(sid,true);pb=60}
 try{map.fitBounds(b,{paddingTopLeft:[30,30],paddingBottomRight:[30,pb],maxZoom:18,animate:true})}
 catch(e){try{map.setView(b.getCenter(),Math.min(17,map.getMaxZoom()||17))}catch(_){toast('زوم روی لایه ممکن نشد')}}
}
function renderList(){
 const el=$('layList');
 if(!layers.length){el.innerHTML='<div style="color:#666;font-size:13px">هنوز لایه‌ای بارگذاری نشده. «باز کردن فایل» را بزنید.</div>';return}
 el.innerHTML='';
 layers.forEach(L_=>{
  const s=stats(L_.geo),d=document.createElement('div');d.className='lay';
  d.innerHTML=`<b>${esc(L_.name)}${L_.res?' <span class="pill">نتیجه تحلیل</span>':''}</b><div style="font-size:12px">نقطه ${s.p} | خط ${s.l} | چندضلعی ${s.a}</div>
  <div class="row"><label><input type="checkbox" ${L_.on?'checked':''}> نمایش</label><input type="color" value="${L_.color}">
   ${s.a?`<label style="font-size:12px"><input type="checkbox" class="fillcb" ${L_.fill!==false?'checked':''}> رنگ داخل</label><label style="font-size:12px"><input type="checkbox" class="dashcb" ${L_.dash?'checked':''}> خط‌چین</label>`:''}
  ${s.p?`<button type="button" class="icb icsel"></button>`:''}<button type="button" class="icb symb">🎨 رنگ‌بندی</button><button type="button" class="icb labb">🏷 لیبل</button><button type="button" class="icb tblb">📋 جدول مشخصات</button><button type="button" class="icb splb">✂ تفکیک ستون</button><button type="button" class="icb cdlb">🗑 حذف ستون</button></div>
  <div class="icgrid" hidden></div>
  <div class="symt" id="symt-${L_.id}" style="font-size:12px;color:var(--mt)"></div><div class="sympanel" hidden></div>
  <div class="symt" id="labt-${L_.id}" style="font-size:12px;color:var(--mt)"></div><div class="labpanel" hidden></div>
  <div class="row"><button class="btn g">زوم</button><button class="btn r">حذف</button></div>`;
  const cb=d.querySelector('input[type=checkbox]'),cl=d.querySelector('input[type=color]'),icb=d.querySelector('.icsel'),icg=d.querySelector('.icgrid'),[bz,bd]=d.querySelectorAll('button.btn');
  const fillIc=()=>{if(!icb)return;icb.innerHTML=icSvg(L_.icon,L_.color,26)+'<span>'+ICONS[L_.icon][0]+'</span> ▾';icg.innerHTML=Object.keys(ICONS).map(k=>`<button type="button" data-k="${k}" class="${k===L_.icon?'on':''}">${icSvg(k,L_.color,32)}<span>${ICONS[k][0]}</span></button>`).join('')};fillIc();
  cb.onchange=()=>{cb.checked?L_.lyr.addTo(map):map.removeLayer(L_.lyr)};
  cl.onchange=()=>{L_.color=cl.value;rebuild(L_);fillIc()};
   {const fc=d.querySelector('.fillcb'),dc=d.querySelector('.dashcb');if(fc){fc.onchange=()=>{L_.fill=fc.checked;rebuild(L_)};dc.onchange=()=>{L_.dash=dc.checked;rebuild(L_)}}}
  if(icb){icb.onclick=()=>{icg.hidden=!icg.hidden};icg.onclick=e=>{const b=e.target.closest('button');if(!b)return;L_.icon=b.dataset.k;rebuild(L_);fillIc();icg.hidden=true}}
  {const sb=d.querySelector('.symb'),sp=d.querySelector('.sympanel'),st=d.querySelector('.symt');if(L_.sym)st.textContent='رنگ‌بندی بر اساس ستون «'+L_.sym.field+'»';sb.onclick=()=>{sp.hidden=!sp.hidden;if(!sp.hidden)symPanel(L_,sp)};
  const lb=d.querySelector('.labb'),lp=d.querySelector('.labpanel'),lt=d.querySelector('[id^=labt-]');if(L_.lab&&L_.lab.on)lt.textContent='لیبل: '+(L_.lab.src==='expr'?'عبارت محاسباتی':'ستون «'+L_.lab.field+'»');
  lb.onclick=()=>{lp.hidden=!lp.hidden;if(!lp.hidden)labPanel(L_,lp)}}
  bz.onclick=()=>zoomLayer(L_);
  d.querySelector('.tblb').onclick=()=>atOpen(L_);
  d.querySelector('.splb').onclick=()=>splitOpen(L_);d.querySelector('.cdlb').onclick=()=>colsDeleteOpen(L_);
  bd.onclick=async()=>{if(await dlg('لایه «'+L_.name+'» حذف شود؟')){removeLayerObj(L_);renderList()}};
  el.appendChild(d)})}
renderList();
