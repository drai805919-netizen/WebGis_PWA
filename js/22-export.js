/* ---------- Save / Export (checkbox selection, GeoJSON, ZIP, QGIS package) ---------- */
const safeName=n=>String(n).replace(/[\\/:*?"<>|]+/g,'_').trim()||'layer';
const stampNow=()=>new Date().toISOString().slice(0,16).replace(/[:T]/g,'-');
async function saveBlob(fn,blob,types,share){
 if(share){
  if(!navigator.share||!navigator.canShare)toast('این مرورگر اشتراک‌گذاری فایل را پشتیبانی نمی‌کند؛ دانلود معمولی انجام می‌شود',6000);
  else{
   let why='';
   for(const t of types){
    const f=new File([blob],fn,{type:t});
    if(!navigator.canShare({files:[f]})){why='نوع '+t+' مجاز نیست';continue}
    try{await navigator.share({files:[f],title:fn});toast('منوی اشتراک‌گذاری بسته شد',2500);return}
    catch(e){if(e.name==='AbortError')return;why=e.name+': '+e.message}}
   toast('اشتراک‌گذاری ممکن نشد ('+why+')؛ دانلود معمولی انجام می‌شود',8000)}}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);
 a.download=fn;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),8000);
 toast('دانلود شد: '+fn+' (پوشه Downloads مرورگر)',6000)}
function dl(name,obj){
 const fn=safeName(name).replace(/\.(geojson|json|kml|kmz|gpx)$/i,'')+'.geojson';
 return saveBlob(fn,new Blob([JSON.stringify(obj,null,1)],{type:'application/geo+json'}),['text/plain','application/geo+json','application/json'],$('svShare').checked)}
const DATA_IMG=/^data:image\/(jpeg|png|webp|gif);base64,/;
const photoCount=L_=>{let n=0;L_.geo.features.forEach(f=>{const p=f.properties||{};for(const k in p)if(typeof p[k]==='string'&&(DATA_IMG.test(p[k])||p[k].startsWith('photo:')))n++});return n};
const svSel=new Set(),svSeen=new Set();
function svUpd(){
 const n=layers.filter(l=>svSel.has(l.id)).length;
 $('svInfo').textContent=`${n} از ${layers.length} لایه انتخاب شده`;
 $('svAllChk').checked=n===layers.length&&n>0}
function renderSave(){
 const el=$('svList');
 if(!layers.length){el.innerHTML='<div style="color:#666;font-size:13px">لایه‌ای برای ذخیره وجود ندارد.</div>';$('svGo').style.display='none';$('svAllRow').style.display='none';$('svInfo').textContent='';return}
 $('svGo').style.display='';$('svAllRow').style.display='';
 [...svSel].forEach(id=>{if(!layers.some(l=>l.id===id))svSel.delete(id)});
 layers.forEach(l=>{if(!svSeen.has(l.id)){svSeen.add(l.id);if(!l.res)svSel.add(l.id)}});
 el.innerHTML='';
 let hdr=false;
 [...layers.filter(l=>!l.res),...layers.filter(l=>l.res)].forEach(L_=>{
  if(L_.res&&!hdr){hdr=true;const h=document.createElement('div');h.style.cssText='font-weight:700;margin:10px 0 2px;color:#a5281b';h.textContent='نتایج تحلیل (شمارش / شناسایی)';el.appendChild(h)}
  const s=stats(L_.geo),pc=photoCount(L_),d=document.createElement('label');d.className='lay';d.style.cssText='display:flex;gap:10px;align-items:center';
  d.innerHTML=`<input type="checkbox" ${svSel.has(L_.id)?'checked':''} style="width:22px;height:22px;flex:none"><span><b>${esc(L_.name)}</b><span style="font-size:12px">${L_.geo.features.length} عارضه — نقطه ${s.p} | خط ${s.l} | چندضلعی ${s.a}${pc?' | عکس '+pc:''}</span></span>`;
  d.querySelector('input').onchange=e=>{e.target.checked?svSel.add(L_.id):svSel.delete(L_.id);svUpd()};
  el.appendChild(d)});
 svUpd()}
$('svAllChk').onchange=e=>{layers.forEach(l=>e.target.checked?svSel.add(l.id):svSel.delete(l.id));renderSave()};

/* --- QGIS package: per-geometry GeoJSON (Multi*), photos extracted to photos/, .qgs project --- */
function splitByGeom(L_){
 const out={Point:[],LineString:[],Polygon:[]};
 const walk=(g,pr)=>{if(!g)return;
  if(g.type==='GeometryCollection')return g.geometries.forEach(x=>walk(x,pr));
  const k=/Point/.test(g.type)?'Point':/Line/.test(g.type)?'LineString':'Polygon';
  out[k].push({properties:pr,geometry:/^Multi/.test(g.type)?g:{type:'Multi'+g.type,coordinates:[g.coordinates]}})};
 L_.geo.features.forEach(f=>walk(f.geometry,f.properties||{}));
 return out}
const QGS_CRS='<spatialrefsys><wkt>GEOGCS["WGS 84",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]]</wkt><srsid>3452</srsid><srid>4326</srid><authid>EPSG:4326</authid><description>WGS 84</description><projectionacronym>longlat</projectionacronym><ellipsoidacronym>EPSG:7030</ellipsoidacronym><geographicflag>true</geographicflag></spatialrefsys>';
function qgsXml(en,bb){
 const gt={Point:'Point',LineString:'Line',Polygon:'Polygon'};
 const tree=en.map(e=>`<layer-tree-layer id="${e.id}" name="${esc(e.name)}" source="./${e.file}|layername=${e.base}" providerKey="ogr" checked="Qt::Checked" expanded="1"><customproperties/></layer-tree-layer>`).join('');
 const lyr=en.map(e=>{
  const fc=e.photo?`<fieldConfiguration><field name="photo" configurationFlags="None"><editWidget type="ExternalResource"><config><Option type="Map"><Option name="DocumentViewer" type="int" value="1"/><Option name="DocumentViewerHeight" type="int" value="0"/><Option name="DocumentViewerWidth" type="int" value="0"/><Option name="FileWidget" type="bool" value="true"/><Option name="FileWidgetButton" type="bool" value="true"/><Option name="FileWidgetFilter" type="QString" value=""/><Option name="RelativeStorage" type="int" value="1"/><Option name="StorageMode" type="QString" value="Files"/></Option></config></editWidget></field></fieldConfiguration>`:'';
  const tip=e.photo?`<mapTip enabled="1">${esc(`<div style="direction:rtl"><b>[% coalesce(attribute($currentfeature,'نام'),'') %]</b><br><img src="file:///[% @project_folder %]/[% "photo" %]" width="240"></div>`)}</mapTip>`:'';
  return `<maplayer type="vector" geometry="${gt[e.type]}" autoRefreshEnabled="0"><id>${e.id}</id><datasource>./${e.file}|layername=${e.base}</datasource><layername>${esc(e.name)}</layername><srs>${QGS_CRS}</srs><provider encoding="UTF-8">ogr</provider>${fc}${tip}</maplayer>`}).join('');
 return `<!DOCTYPE qgis PUBLIC 'http://mrcc.com/qgis.dtd' 'SYSTEM'>
<qgis projectname="GeoNegar" version="3.28.0-Firenze">
<title>GeoNegar export</title>
<projectCrs>${QGS_CRS}</projectCrs>
<layer-tree-group><customproperties/>${tree}</layer-tree-group>
<projectlayers>${lyr}</projectlayers>
<mapcanvas name="theMapCanvas" annotationsVisible="1"><units>degrees</units><extent><xmin>${bb[0]}</xmin><ymin>${bb[1]}</ymin><xmax>${bb[2]}</xmax><ymax>${bb[3]}</ymax></extent><rotation>0</rotation><destinationsrs>${QGS_CRS}</destinationsrs></mapcanvas>
</qgis>`}
async function buildQgis(sel){
 const zip=new JSZip(),ph=zip.folder('photos'),en=[],bb=[180,90,-180,-90];let pc=0,pn=0;
 sel.forEach((L_,i)=>{
  const sp=splitByGeom(L_);
  [['Point','points'],['LineString','lines'],['Polygon','polygons']].forEach(([k,sfx])=>{
   const fs=sp[k];if(!fs.length)return;
   const base='L'+String(i+1).padStart(2,'0')+'_'+sfx;let hasPh=false;
   const feats=fs.map(f=>{
    const pr={'layer':L_.name};let n=0;
    for(const key in f.properties){
     const v=f.properties[key];
     if(typeof v==='string'&&DATA_IMG.test(v)){
      const ext=v.slice(11,v.indexOf(';')).replace('jpeg','jpg'),fn=`${base}_${++pc}.${ext}`;
      ph.file(fn,v.slice(v.indexOf(',')+1),{base64:true,compression:'STORE'});
      pr[n===0?'photo':'photo_'+(n+1)]='photos/'+fn;n++;hasPh=true;pn++}
     else pr[key]=(v!==null&&typeof v==='object')?JSON.stringify(v):v}
    return{type:'Feature',properties:pr,geometry:f.geometry}});
   const fc={type:'FeatureCollection',name:base,crs:{type:'name',properties:{name:'urn:ogc:def:crs:OGC:1.3:CRS84'}},features:feats};
   try{const b=turf.bbox(fc);bb[0]=Math.min(bb[0],b[0]);bb[1]=Math.min(bb[1],b[1]);bb[2]=Math.max(bb[2],b[2]);bb[3]=Math.max(bb[3],b[3])}catch(e){}
   zip.file(base+'.geojson',JSON.stringify(fc));
   en.push({id:base+'_'+Math.random().toString(36).slice(2,8),base,file:base+'.geojson',name:L_.name+' ('+{Point:'نقطه',LineString:'خط',Polygon:'چندضلعی'}[k]+')',type:k,photo:hasPh})})});
 if(!en.length)throw new Error('عارضه‌ای برای خروجی وجود ندارد');
 if(bb[0]>bb[2])bb.splice(0,4,44,25,63,40);
 zip.file('geonegar.qgs',qgsXml(en,bb));
 zip.file('README.txt',`بسته خروجی ژئونگار برای QGIS — ${jalali()}\r\n\r\n1) پوشه ZIP را کامل Extract کنید (نه اینکه داخل ZIP باز کنید).\r\n2) فایل geonegar.qgs را در QGIS 3.x باز کنید.\r\n   اگر پروژه باز نشد: فایل‌های *.geojson را به QGIS بکشید و رها کنید (سیستم مختصات EPSG:4326).\r\n3) عکس‌ها در پوشه photos/ هستند و مسیر نسبی آن‌ها در فیلد photo ذخیره شده است.\r\n   - نمایش با Map Tips: View > Show Map Tips و نگه داشتن ماوس روی عارضه.\r\n   - نمایش در فرم: Layer Properties > Attributes Form > فیلد photo > Widget Type = Attachment (Relative to project path).\r\n\r\nلایه‌ها: ${en.length} | عکس‌ها: ${pn}\r\n${en.map(e=>e.file+' = '+e.name).join('\r\n')}\r\n`);
 return{blob:await zip.generateAsync({type:'blob',compression:'DEFLATE',compressionOptions:{level:4}}),n:en.length,pn}}
$('svGo').onclick=async()=>{
 const sel=layers.filter(l=>svSel.has(l.id));
 if(!sel.length)return toast('حداقل یک لایه را انتخاب کنید');
 if(!sel.some(l=>l.geo.features.length))return toast('لایه‌های انتخابی خالی هستند');
 const fmt=$('svFmt').value,sh=$('svShare').checked,b=$('svGo');b.disabled=true;
 try{
  const selI=await Promise.all(sel.map(async L_=>({id:L_.id,name:L_.name,geo:await PH.inlineGeo(L_.geo)})));
  if(fmt==='geojson'){
   if(selI.length===1)await dl(selI[0].name,{type:'FeatureCollection',features:selI[0].geo.features});
   else{const fs=[];selI.forEach(L_=>L_.geo.features.forEach(f=>fs.push({type:'Feature',properties:Object.assign({},f.properties,{'لایه':L_.name}),geometry:f.geometry})));
    await dl('geonegar-selected-'+stampNow(),{type:'FeatureCollection',features:fs})}}
  else if(fmt==='zip'){
   const zip=new JSZip(),used=new Set();
   selI.forEach(L_=>{let n=safeName(L_.name),k=n,i=1;while(used.has(k))k=n+'_'+(++i);used.add(k);
    zip.file(k+'.geojson',JSON.stringify({type:'FeatureCollection',features:L_.geo.features}))});
   await saveBlob('geonegar-layers-'+stampNow()+'.zip',await zip.generateAsync({type:'blob',compression:'DEFLATE'}),['application/zip','application/octet-stream'],sh)}
  else if(fmt==='gpkg'){
   toast('در حال ساخت GeoPackage ...',2500);await new Promise(r=>setTimeout(r,50));
   const u8=gpkgWrite(selI.map(L_=>({name:L_.name,geo:L_.geo})));
   await saveBlob('geonegar-'+stampNow()+'.gpkg',new Blob([u8],{type:'application/geopackage+sqlite3'}),['application/geopackage+sqlite3','application/octet-stream'],sh);
   toast(`GeoPackage: ${sel.length} لایه، ${(u8.length/1048576).toFixed(2)} مگابایت`,5000)}
  else if(fmt==='csv'){
   const csv=csvOf(sel);
   await saveBlob('geonegar-'+stampNow()+'.csv',new Blob([csv],{type:'text/csv;charset=utf-8'}),['text/csv','text/plain'],sh)}
  else{
   toast('در حال ساخت بسته QGIS ...',2500);
   const r=await buildQgis(selI);
   await saveBlob('geonegar-qgis-'+stampNow()+'.zip',r.blob,['application/zip','application/octet-stream'],sh);
   toast(`بسته QGIS: ${r.n} لایه، ${r.pn} عکس`,5000)}
 }catch(e){toast('خطا در ساخت خروجی: '+e.message,7000)}
 b.disabled=false};
