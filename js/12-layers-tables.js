/* ---------- Layers ---------- */
const layers=[],colors=['#1f6f5c','#d35400','#2e5aac','#8e44ad','#c0392b','#16a085'];let lid=0;
const MAX=25*1024*1024;
$('file').onchange=async e=>{
 const all=[...e.target.files],loose={},rest=[];
 all.forEach(f=>{const m=/^(.*)\.(shp|dbf|prj|cpg|shx)$/i.exec(f.name);if(m){const k=m[1].toLowerCase();(loose[k]=loose[k]||{})[m[2].toLowerCase()]=f}else rest.push(f)});
 for(const k in loose)await shpLoadLoose(loose[k],k);
 const ph=rest.filter(f=>gpIsJpg(f.name));
 if(ph.length>1)await photosLoad(ph);
 for(const f of rest)if(ph.length<2||!gpIsJpg(f.name))await loadFile(f);
 e.target.value=''};
/* ---------- Tables: CSV / Excel (.xlsx) with coordinates (lon/lat or UTM zone 39N) -> point layer ---------- */
function csvParse(text){
 text=String(text).replace(/^\ufeff/,'');
 const first=text.split(/\r?\n/,1)[0]||'';
 let d=',',best=-1;
 [',',';','\t','|'].forEach(c=>{const n=first.split(c).length-1;if(n>best){best=n;d=c}});
 const rows=[];let row=[],cur='',q=false;
 for(let i=0;i<text.length;i++){
  const ch=text[i];
  if(q){if(ch==='"'){if(text[i+1]==='"'){cur+='"';i++}else q=false}else cur+=ch}
  else if(ch==='"'&&cur==='')q=true;
  else if(ch===d){row.push(cur);cur=''}
  else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cur);cur='';rows.push(row);row=[]}
  else cur+=ch}
 if(cur!==''||row.length){row.push(cur);rows.push(row)}
 return rows.filter(r=>r.some(c=>String(c).trim()!==''))}
async function readText(f){
 const buf=await f.arrayBuffer();
 try{return new TextDecoder('utf-8',{fatal:true}).decode(buf)}
 catch(e){try{return new TextDecoder('windows-1256').decode(buf)}catch(e2){return new TextDecoder().decode(buf)}}}
const xmlDec=s=>String(s).replace(/&#x([0-9a-f]+);/gi,(m,h)=>String.fromCodePoint(parseInt(h,16))).replace(/&#(\d+);/g,(m,n)=>String.fromCodePoint(+n)).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&');
const xmlTs=s=>{const o=[];String(s).replace(/<t\b[^>]*>([\s\S]*?)<\/t>/g,(m,t)=>{o.push(xmlDec(t));return m});return o.join('')};
const xmlAttr=(tag,n)=>{const m=tag.match(new RegExp('(?:^|[\\s<])'+n+'="([^"]*)"'));return m?xmlDec(m[1]):''};
function colIdx(ref){const m=/^([A-Z]+)/i.exec(ref);if(!m)return -1;let n=0;for(const ch of m[1].toUpperCase())n=n*26+ch.charCodeAt(0)-64;return n-1}
/* files: {path: xmlString} -> [{name,rows}] */
function xlsxParse(files){
 const shared=[];const ss=files['xl/sharedStrings.xml'];
 if(ss)ss.replace(/<si\b[^>]*>([\s\S]*?)<\/si>/g,(m,b)=>{shared.push(xmlTs(b));return m});
 const wb=files['xl/workbook.xml']||'',rels=files['xl/_rels/workbook.xml.rels']||'',map={};
 rels.replace(/<Relationship\b[^>]*>/g,t=>{map[xmlAttr(t,'Id')]=xmlAttr(t,'Target');return t});
 const out=[];
 wb.replace(/<sheet\b[^>]*>/g,t=>{
  const name=xmlAttr(t,'name'),rid=xmlAttr(t,'r:id');let tg=map[rid]||'';if(!tg)return t;
  tg=tg.replace(/^\/+/,'');const path=tg.startsWith('xl/')?tg:'xl/'+tg,xml=files[path];if(!xml)return t;
  const rows=[];
  xml.replace(/<row\b[^>]*>([\s\S]*?)<\/row>/g,(m,rb)=>{
   const r=[];
   rb.replace(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g,(mm,at,body)=>{
    const ci=colIdx(xmlAttr(at,'r'));if(ci<0||ci>500)return mm;
    const ty=xmlAttr(at,'t');let v='';
    if(body){
     if(ty==='inlineStr')v=xmlTs(body);
     else{const mv=body.match(/<v>([\s\S]*?)<\/v>/);if(mv){const raw=xmlDec(mv[1]);v=ty==='s'?(shared[+raw]??''):ty==='e'?'':raw}}}
    while(r.length<ci)r.push('');r[ci]=v;return mm});
   rows.push(r);return m});
  out.push({name,rows:rows.filter(r=>r.some(c=>String(c).trim()!==''))});return t});
 return out}
const DIG='۰۱۲۳۴۵۶۷۸۹',DIGA='٠١٢٣٤٥٦٧٨٩';
function tabNum(v){
 if(typeof v==='number')return v;
 let s=String(v==null?'':v).trim();if(!s)return NaN;
 s=s.replace(/[۰-۹]/g,d=>DIG.indexOf(d)).replace(/[٠-٩]/g,d=>DIGA.indexOf(d)).replace(/٫/g,'.').replace(/[٬\s]/g,'');
 if(/^-?\d+,\d+$/.test(s))s=s.replace(',','.');else s=s.replace(/,/g,'');
 return /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(s)?Number(s):NaN}
const hNorm=h=>String(h==null?'':h).toLowerCase().replace(/[\s_\-\.\(\)\[\]:]/g,'');
const H_LON=['lon','long','lng','longitude','lon_dd','طول','طولجغرافیایی','طولمرکز'].map(hNorm),H_LAT=['lat','latitude','lat_dd','عرض','عرضجغرافیایی','عرضمرکز'].map(hNorm);
const H_E=['e','east','easting','utme','utmx','xutm','x','xcoord','xcoordinate','eastingm'].map(hNorm),H_N=['n','north','northing','utmn','utmy','yutm','y','ycoord','ycoordinate','northingm'].map(hNorm);
/* WKT <-> GeoJSON (برای رفت‌وبرگشت کامل خطوط و پلیگون‌ها در CSV) */
function wktParse(s){
 try{
  const m=/^(MULTIPOINT|MULTILINESTRING|MULTIPOLYGON|LINESTRING|POLYGON|POINT)\s*(?:ZM|Z|M)?\s*(\(.*\))\s*$/is.exec(String(s).trim());if(!m)return null;
  const T=m[1].toUpperCase(),num='[-+]?(?:\\d+\\.?\\d*|\\.\\d+)(?:[eE][-+]?\\d+)?';
  const js=m[2].replace(new RegExp('('+num+')\\s+('+num+')(?:\\s+'+num+')*','g'),'[$1,$2]').replace(/\(/g,'[').replace(/\)/g,']');
  let c=JSON.parse(js);
  if(T==='POINT')c=c[0];else if(T==='MULTIPOINT')c=c.map(a=>Array.isArray(a[0])?a[0]:a);
  const okc=x=>Array.isArray(x)?(typeof x[0]==='number'?x.length>=2&&isFinite(x[0])&&isFinite(x[1]):x.length>0&&x.every(okc)):false;
  if(!okc(c))return null;
  return{type:{POINT:'Point',MULTIPOINT:'MultiPoint',LINESTRING:'LineString',MULTILINESTRING:'MultiLineString',POLYGON:'Polygon',MULTIPOLYGON:'MultiPolygon'}[T],coordinates:c}
 }catch(e){return null}}
const wktC=c=>(+c[0]).toFixed(7)+' '+(+c[1]).toFixed(7),wktR=r=>'('+r.map(wktC).join(', ')+')';
function wktOf(g){
 if(!g)return '';
 switch(g.type){
  case 'LineString':return 'LINESTRING '+wktR(g.coordinates);
  case 'MultiLineString':return 'MULTILINESTRING ('+g.coordinates.map(wktR).join(', ')+')';
  case 'Polygon':return 'POLYGON ('+g.coordinates.map(wktR).join(', ')+')';
  case 'MultiPolygon':return 'MULTIPOLYGON ('+g.coordinates.map(p=>'('+p.map(wktR).join(', ')+')').join(', ')+')';
  case 'MultiPoint':return 'MULTIPOINT ('+g.coordinates.map(c=>'('+wktC(c)+')').join(', ')+')';
  default:return ''}}
/* rows[0] = header. returns {geo,info}. utm: converter {inv(E,N)->{lon,lat}} (zone 39N) */
function tableToGeo(rows,utm){
 if(!rows||rows.length<2)throw new Error('جدول داده‌ای ندارد');
 if(rows.length>200001)throw new Error('تعداد ردیف‌ها بیش از ۲۰۰ هزار است');
 let hdr=rows[0].map(h=>String(h==null?'':h).trim());
 const nh=hdr.map(hNorm),find=l=>nh.findIndex(h=>l.includes(h)&&h);
 const own=nh[0]===hNorm('لایه')&&nh[1]===hNorm('نوع هندسه')&&nh[2]===hNorm('طول (مرکز)')&&nh[3]===hNorm('عرض (مرکز)'),iw=own&&nh[4]===hNorm('هندسه (WKT)')?4:-1;
  let ix=find(H_LON),iy=find(H_LAT),mode='ll',swapN=false;
  if(own){ix=2;iy=3}
 if(ix<0||iy<0){
  const ie=find(H_E),inn=find(H_N);
  if(ie<0||inn<0)throw new Error('ستون مختصات پیدا نشد. نام ستون‌ها باید مثل lon و lat (یا طول و عرض) یا X و Y / Easting و Northing (UTM زون 39N) باشد. ستون‌ها: '+hdr.slice(0,12).join('، '));
  ix=ie;iy=inn;mode=null}
 const data=rows.slice(1),vals=data.map(r=>[tabNum(r[ix]),tabNum(r[iy])]);
 const ok=vals.filter(v=>isFinite(v[0])&&isFinite(v[1]));
 if(!ok.length)throw new Error('هیچ ردیفی مختصات عددی معتبر ندارد');
 const inLL=ok.every(v=>Math.abs(v[0])<=180&&Math.abs(v[1])<=90),
  inUTM=ok.every(v=>v[0]>=100000&&v[0]<=900000&&v[1]>=0&&v[1]<=1e7);
 if(mode===null){mode=inLL?'ll':inUTM?'utm':null;
  if(!mode)throw new Error('مقادیر ستون‌های X و Y نه درجه (طول/عرض) است و نه UTM معتبر (X بین ۱۰۰ تا ۹۰۰ هزار، Y تا ۱۰ میلیون)')}
 else if(!inLL){
  if(inUTM)mode='utm';
  else{const sw=ok.every(v=>Math.abs(v[1])<=180&&Math.abs(v[0])<=90);
   if(sw){swapN=true}else throw new Error('مقادیر طول/عرض خارج از محدوده معتبر است')}}
 const seen=new Set();hdr=hdr.map((h,i)=>{let n=h||('ستون'+(i+1)),b=n,k=2;while(seen.has(n))n=b+'_'+(k++);seen.add(n);return n});
 const feats=[],gmap={};let skipped=0,outZone=0,wktN=0,wktBad=0,centOnly=0,circN=0;
 data.forEach((r,ri)=>{
  let x=tabNum(r[ix]),y=tabNum(r[iy]);
  if(!isFinite(x)||!isFinite(y)){skipped++;return}
  let lon,lat;
  if(mode==='utm'){const c=utm.inv(x,y);lon=c.lon;lat=c.lat;if(lon<42||lon>60)outZone++}
  else if(swapN){lon=y;lat=x}else{lon=x;lat=y}
  if(!(Math.abs(lon)<=180&&Math.abs(lat)<=90)){skipped++;return}
  const p={};
  hdr.forEach((h,i)=>{if(own&&(i<4||i===iw))return;let v=r[i];if(v===undefined||v===null)v='';if(typeof v==='string'){v=v.trim();if(/^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(v))v=Number(v)}if(own&&v==='')return;p[h]=v});
   let geom={type:'Point',coordinates:[+lon.toFixed(7),+lat.toFixed(7)]};
   if(own){const w=iw>=0?String(r[iw]||'').trim():'';
    if(w){const g2=wktParse(w);if(g2){geom=g2;wktN++}else wktBad++}
    else if(String(r[1]||'').trim()==='چندضلعی'&&hdr.indexOf('نوع')>=0&&String(r[hdr.indexOf('نوع')]).trim()==='محدوده شناسایی'&&/نقطه/.test(String(r[hdr.indexOf('روش شناسایی')]||''))&&+String(r[hdr.indexOf('شعاع/فاصله (متر)')]||0)>0&&typeof turf!=='undefined'){try{geom=turf.circle([lon,lat],+String(r[hdr.indexOf('شعاع/فاصله (متر)')])/1000,{steps:72,units:'kilometers'}).geometry;circN++}catch(e){}}
    else if(String(r[1]||'').trim()!=='نقطه'&&String(r[1]||'').trim()!=='')centOnly++}
   const ft={type:'Feature',properties:p,geometry:geom};feats.push(ft);
   if(own){const ln=String(r[0]||'').trim()||'—';(gmap[ln]=gmap[ln]||[]).push(ft)}});
 if(!feats.length)throw new Error('هیچ ردیف معتبری برای نمایش پیدا نشد');
 let info=`${feats.length} نقطه (${mode==='utm'?'UTM زون 39N ← WGS84':'طول/عرض'})`;
 if(swapN)info+=' | ترتیب طول و عرض جابه‌جا تشخیص داده شد و اصلاح شد';
 if(skipped)info+=` | ${skipped} ردیف بدون مختصات معتبر حذف شد`;
 if(outZone)info+=` | هشدار: ${outZone} نقطه خارج از محدوده زون ۳۹ است (شاید زون دیگری باشد)`;
 if(own){info+=' | فایل خروجی خود برنامه شناسایی شد'+(Object.keys(gmap).length>1?' و به '+Object.keys(gmap).length+' لایه تفکیک شد':'');
   if(wktN)info+=` | هندسه‌ی ${wktN} خط/چندضلعی بازیابی شد`;
   if(circN)info+=` | محدوده‌ی ${circN} شناسایی نقطه‌ای از روی مرکز و شعاع بازسازی شد`;
   if(wktBad)info+=` | هشدار: هندسه‌ی ${wktBad} ردیف خوانده نشد (به‌صورت نقطه‌ی مرکز آمد)`;
   if(centOnly)info+=` | هشدار: ${centOnly} خط/چندضلعی در این CSV فقط مرکز دارد و به‌صورت نقطه بازیابی شد (برای حفظ هندسه از GeoJSON/KML یا CSV نسخه‌ی جدید استفاده کنید)`}
  return{geo:{type:'FeatureCollection',features:feats},info,groups:own?Object.keys(gmap).map(k=>({name:k,geo:{type:'FeatureCollection',features:gmap[k]}})):null}}
function tabAdd(rows,name){const r=tableToGeo(rows,UTM);checkCoords(r.geo);
 if(r.groups&&r.groups.length)r.groups.forEach(g=>addLayer(g.name==='—'?name:g.name,g.geo));else addLayer(name,r.geo);
 toast(name+': '+r.info,9000)}
async function xlsxLoad(f){
 const z=await JSZip.loadAsync(await f.arrayBuffer()),files={};
 for(const n of Object.keys(z.files)){if(z.files[n].dir)continue;if(/^xl\/(workbook\.xml|sharedStrings\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^\/]+\.xml)$/.test(n))files[n]=await z.files[n].async('string')}
 const sheets=xlsxParse(files).filter(s=>s.rows.length>1);
 if(!sheets.length)throw new Error('برگه‌ای با داده در فایل Excel پیدا نشد');
 let n=0,lastErr=null;
 for(const sh of sheets){try{tabAdd(sh.rows,f.name+(sheets.length>1?' – '+sh.name:''));n++}catch(e){lastErr=e}}
 if(!n)throw lastErr||new Error('ستون مختصات در هیچ برگه‌ای پیدا نشد')}

async function loadFile(f){
 try{
  const ext=f.name.split('.').pop().toLowerCase(),lim=ext==='gpkg'?150*1024*1024:ext==='zip'?100*1024*1024:MAX;
  if(f.size>lim)throw new Error('حجم فایل بیش از '+Math.round(lim/1048576)+' مگابایت است');
  let geo;
  if(ext==='gpkg'){
   toast('در حال خواندن GeoPackage ...',3000);await new Promise(r=>setTimeout(r,60));
   const res=gpkgRead(await f.arrayBuffer());
   if(!res.layers.length)throw new Error('لایه برداری (features) در این GeoPackage پیدا نشد');
   res.layers.forEach(l=>{checkCoords(l.geo);addLayer(l.name,l.geo)});
   if(res.warn.length)toast(res.warn.join(' | '),9000);
   return}
  if(ext==='zip'){toast('در حال خواندن ZIP ...',3000);await new Promise(r=>setTimeout(r,60));await zipOpen(f);return}
  if(gpIsJpg(f.name)){await photosLoad([f]);return}
  if(ext==='shp'){await shpLoadLoose({shp:f},f.name);return}
  if(ext==='kmz'){
   const z=await JSZip.loadAsync(await f.arrayBuffer());
   const k=Object.keys(z.files).find(n=>/\.kml$/i.test(n)&&!z.files[n].dir);
   if(!k)throw new Error('فایل KML داخل KMZ پیدا نشد');
   geo=kml2geo(await z.files[k].async('string'))}
  else if(ext==='kml')geo=kml2geo(await f.text());
  else if(ext==='gpx')geo=gpx2geo(await f.text());
  else if(ext==='geojson'||ext==='json')geo=normGeo(JSON.parse(await f.text()));
  else if(ext==='csv'||ext==='tsv'||ext==='txt'){tabAdd(csvParse(await readText(f)),f.name);return}
  else if(ext==='xlsx'){toast('در حال خواندن Excel ...',2500);await xlsxLoad(f);return}
  else if(ext==='xls')throw new Error('فرمت قدیمی .xls پشتیبانی نمی‌شود؛ فایل را در Excel به‌صورت .xlsx یا CSV ذخیره کنید');
  else throw new Error('فرمت پشتیبانی نمی‌شود: '+ext);
  geo=normGeo(geo);checkCoords(geo);addLayer(f.name,geo);
 }catch(err){toast(f.name+': '+err.message,6000)}}
const isImg=v=>typeof v==='string'&&(v.startsWith('photo:')||/^data:image\/(jpeg|png|webp|gif);base64,/.test(v)||/^https?:\/\/\S+\.(jpe?g|png|webp|gif)(\?\S*)?$/i.test(v));
function popupHtml(p){
 const k=Object.keys(p||{}).filter(x=>!isImg(p[x]));
 if(!k.length)return'<i>بدون اطلاعات توصیفی</i>';
 return'<table>'+k.map(x=>`<tr><td>${esc(x)}</td><td>${/<[a-z][\s\S]*>/i.test(p[x])?esc(String(p[x]).replace(/<[^>]*>/g,' ')):esc(p[x])}</td></tr>`).join('')+'</table>'}
function coordHtml(f){
 try{const pt=f.geometry.type==='Point',c=pt?f.geometry.coordinates:turf.centroid(f).geometry.coordinates,u=UTM.fwd(c[1],c[0]);
  return `<div style="margin-top:6px;padding-top:4px;border-top:1px solid #e3e8e5;font-size:12px">${pt?'':'مرکز عارضه — '}طول: <b dir="ltr">${c[0].toFixed(6)}</b> | عرض: <b dir="ltr">${c[1].toFixed(6)}</b><br>UTM (زون 39N): <b dir="ltr">${u.E.toFixed(0)} / ${u.N.toFixed(0)}</b></div>`}catch(e){return''}}
function photoData(file,max=1024,q=.7){return new Promise((res,rej)=>{
 if(!file||!/^image\//.test(file.type))return rej(new Error('فایل انتخاب‌شده تصویر نیست'));
 const u=URL.createObjectURL(file),im=new Image();
 im.onload=()=>{const r=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');
  c.width=Math.round(im.width*r);c.height=Math.round(im.height*r);c.getContext('2d').drawImage(im,0,0,c.width,c.height);
  URL.revokeObjectURL(u);res(c.toDataURL('image/jpeg',q))};
 im.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('تصویر خوانده نشد'))};im.src=u})}
function ensurePop(L_,l){if(l&&l.feature&&!(l.getPopup&&l.getPopup()))l.bindPopup(()=>popEl(L_,l.feature));return l}
function reopen(L_,f){L_.lyr.eachLayer(l=>{if(l.feature===f){ensurePop(L_,l);l.openPopup()}})}
function featC(f){try{return f.geometry.type==='Point'?f.geometry.coordinates:turf.centroid(f).geometry.coordinates}catch(e){return null}}
const editingF=new WeakSet();
function editForm(L_,f){
 const d=document.createElement('div'),p=f.properties=f.properties||{},inputs=[];
 const atr=ed.active&&ed.mode==='attr';d.innerHTML='<b>ویرایش مشخصات'+(atr?' — '+esc(L_.name):'')+'</b>';
 const css='width:100%;padding:8px;border:1px solid #cfd9d3;border-radius:8px;font:inherit;direction:rtl';
 Object.keys(p).filter(k=>!isImg(p[k])&&!UKEYS.includes(k)&&(p[k]===null||typeof p[k]!=='object')).forEach(k=>{
  const r=document.createElement('div');r.style.margin='6px 0';
  r.innerHTML=`<div style="font-size:12px;color:#1f6f5c;font-weight:700">${esc(k)}</div>`;
  const i=document.createElement('input');i.type='text';i.value=p[k]==null?'':p[k];i.style.cssText=css;r.appendChild(i);d.appendChild(r);inputs.push([k,i])});
 const nk=document.createElement('input'),nv=document.createElement('input');
 nk.placeholder='ستون جدید: نام';nv.placeholder='مقدار';nk.style.cssText=css+';margin-top:6px';nv.style.cssText=css+';margin-top:4px';
 d.appendChild(nk);d.appendChild(nv);
 const mk=(t,c,fn)=>{const b=document.createElement('button');b.className='btn '+c;b.textContent=t;b.style.cssText='margin:8px 4px 0 0';b.onclick=fn;d.appendChild(b)};
 mk('ذخیره','',async()=>{
  if(!L_.user&&!L_._ok&&!await dlg('تغییرات فقط روی نسخه ذخیره‌شده داخل برنامه اعمال می‌شود و فایل اصلی تغییر نمی‌کند. ثبت شود؟'))return;
  if(nk.value.trim()&&UKEYS.includes(nk.value.trim()))return toast('این نام برای فیلدهای ثبت موقعیت کاربر رزرو است و قابل ویرایش نیست');
  const fx=await userFix(true);if(!fx)return;L_._ok=true;
  inputs.forEach(([k,i])=>{const o=p[k];let v=i.value;if(typeof o==='number'&&v.trim()!==''&&!isNaN(+v))v=+v;p[k]=v});
  if(nk.value.trim())p[nk.value.trim()]=nv.value;
  applyStamp(f,fx,'ویرایش');
  editingF.delete(f);rebuild(L_);if(atr){map.closePopup();toast('تغییرات در «'+L_.name+'» ذخیره شد')}else{reopen(L_,f);toast('تغییرات ذخیره شد')}});
 mk('لغو','g',()=>{editingF.delete(f);if(atr)map.closePopup();else reopen(L_,f)});
 return d}
function popEl(L_,f){
 if(ed.active&&ed.mode==='attr'){const d=editForm(L_,f);attrExtras(d,L_,f);return d}
 if(editingF.has(f))return editForm(L_,f);
 const d=document.createElement('div'),p=f.properties||{};
 const mk=(t,c,fn)=>{const b=document.createElement('button');b.className='btn '+c;b.textContent=t;b.style.cssText='margin:6px 0 0 4px';b.onclick=fn;d.appendChild(b);return b};
 d.innerHTML=popupHtml(p);
 const imgs=Object.keys(p).filter(k=>isImg(p[k])).map(k=>p[k]);
 imgs.forEach((v,ix)=>{const i=document.createElement('img');i.alt='عکس';i.className='pimg';i.title='برای بزرگ‌نمایی لمس کنید';
  if(PH.isRef(v)){i.style.minHeight='40px';PH.src(v).then(u=>{if(u)i.src=u;else i.alt='عکس در مخزن پیدا نشد'})}else i.src=v;
  i.onclick=()=>pvOpen(imgs,ix,String(p['نام']||L_.name));d.appendChild(i)});
 if(imgs.length)d.insertAdjacentHTML('beforeend','<div style="font-size:11px;color:#888">برای نمایش تمام‌صفحه روی عکس بزنید</div>');
 d.insertAdjacentHTML('beforeend',coordHtml(f));
 {const c=featC(f);if(c)mk('کپی مختصات','g',async()=>toast(await copyText(cpText(c[1],c[0]))?'📋 کپی شد':'کپی ممکن نشد'))}
 if(f.geometry&&f.geometry.type==='LineString')mk(L_===editL?'ویرایش خط':'ویرایش (کپی در «ویرایش‌ها»)','',()=>{map.closePopup();startEdit(L_,f)});
 if(L_.user||(f.geometry&&f.geometry.type==='Point')){
  const pc=document.createElement('input'),pg=document.createElement('input');
  pc.type=pg.type='file';pc.accept=pg.accept='image/*';pc.setAttribute('capture','environment');pc.hidden=pg.hidden=true;d.appendChild(pc);d.appendChild(pg);
  const onPh=async inp=>{if(!inp.files[0])return;try{const ph=await photoData(inp.files[0]),fx=await userFix(true);if(!fx)return;f.properties=f.properties||{};f.properties['عکس']=await PH.put(ph);applyStamp(f,fx,'ویرایش');rebuild(L_);reopen(L_,f);toast('عکس ذخیره شد')}catch(e){toast(e.message)}finally{inp.value=''}};
  pc.onchange=()=>onPh(pc);pg.onchange=()=>onPh(pg);
  mk(p['عکس']?'📷 تغییر عکس: دوربین':'📷 عکس: دوربین','g',()=>shootPhoto(async d=>{const fx=await userFix(true);if(!fx)return;f.properties=f.properties||{};f.properties['عکس']=await PH.put(d);applyStamp(f,fx,'ویرایش');rebuild(L_);reopen(L_,f);toast('عکس ذخیره شد')},pc));
  mk(p['عکس']?'تغییر عکس: گالری':'عکس: گالری','g',()=>pg.click());
  if(p['عکس'])mk('حذف عکس','r',async()=>{const fx=await userFix(true);if(!fx)return;delete f.properties['عکس'];applyStamp(f,fx,'ویرایش');rebuild(L_);reopen(L_,f)});
  mk('ویرایش مشخصات','',()=>{editingF.add(f);reopen(L_,f)})}
 if(L_.user)mk('حذف','r',async()=>{if(await dlg('این نشانگر حذف شود؟')){L_.geo.features=L_.geo.features.filter(k=>k!==f);rebuild(L_);map.closePopup()}});
 return d}
