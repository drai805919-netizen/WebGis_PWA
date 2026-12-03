/* ---------- Backup / Restore (IndexedDB) ---------- */
async function bkInfo(){
 let h=`لایه‌ها: <b>${layers.length}</b>`;
 try{const e=await navigator.storage.estimate();h+=` | فضای مصرفی مرورگر: <b>${(e.usage/1048576).toFixed(1)} MB</b>`}catch(_){}
 try{const ps=await PH.stats(),u=PH.usedIds();h+=`<br>مخزن عکس: <b>${ps.n}</b> عکس (${(ps.bytes/1048576).toFixed(1)} MB)`+(ps.n>u.size?` — <span style="color:#a5281b">${ps.n-u.size} عکس بی‌مصرف</span>`:'')}catch(_){}
 $('bkInfo').innerHTML=h}
const bkSer=L_=>({id:L_.id,name:L_.name,geo:L_.geo,color:L_.color,icon:L_.icon,on:L_.on,user:L_.user,res:!!L_.res,sym:L_.sym||null,lab:L_.lab||null});
$('bkMake').onclick=async()=>{
 try{
  let all=await DB.all();if(!all.length&&layers.length)all=layers.map(bkSer);
  if(!all.length)return toast('داده‌ای برای پشتیبان‌گیری وجود ندارد');
  const st={};try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith('webgis_'))st[k]=localStorage.getItem(k)}}catch(e){}
  const refs=new Set();all.forEach(l=>l.geo.features.forEach(f=>{const q=f.properties;if(q)for(const k in q)if(PH.isRef(q[k]))refs.add(q[k])}));
   const photos=[];for(const r of refs){const d=await PH.dataUrl(r);if(d)photos.push({id:r.slice(6),data:d})}
   const o={app:'webgis-pwa',schema:2,created:greg(),created_fa:jalali(),count:all.length,settings:st,photos,layers:all};
  await saveBlob('geonegar-backup-'+stampNow()+'.json',new Blob([JSON.stringify(o)],{type:'application/json'}),['text/plain','application/json'],$('bkShare').checked);
  toast('پشتیبان '+all.length+' لایه و '+photos.length+' عکس آماده شد',4000)
 }catch(e){toast('پشتیبان‌گیری ناموفق: '+e.message,7000)}};
function removeLayerObj(L_,dbDel){
 const i=layers.indexOf(L_);if(i>=0)layers.splice(i,1);
 try{if(L_.labL)map.removeLayer(L_.labL);map.removeLayer(L_.lyr);ctl.removeLayer(L_.lyr)}catch(e){}
 if(L_===userL)userL=null;if(L_===editL)editL=null;if(dbDel!==false)DB.del(L_.id)}
$('bkRestore').onclick=()=>$('bkFile').click();
$('bkFile').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 try{
  if(f.size>300*1024*1024)throw new Error('حجم فایل بیش از ۳۰۰ مگابایت است');
  let o;try{o=JSON.parse(await f.text())}catch(_){throw new Error('فایل JSON معتبر نیست')}
  if(!o||o.app!=='webgis-pwa'||!Array.isArray(o.layers))throw new Error('این فایل، پشتیبان ژئونگار نیست');
  const good=[];let bad=0;
  o.layers.forEach(l=>{try{
   if(!l||!l.geo||l.geo.type!=='FeatureCollection'||!Array.isArray(l.geo.features))throw 0;
   if(l.geo.features.length)checkCoords(l.geo);migDates(l.geo);normGC(l.geo);good.push(l)}catch(_){bad++}});
  if(!good.length)throw new Error('هیچ لایه معتبری در فایل پیدا نشد');
  const replace=$('bkMode').value==='replace';
  const msg=replace?`همه ${layers.length} لایه فعلی حذف و با ${good.length} لایه پشتیبان جایگزین می‌شود. ادامه می‌دهید؟`:`${good.length} لایه به لایه‌های فعلی اضافه می‌شود. ادامه می‌دهید؟`;
  if(!await dlg(msg))return;
  if(Array.isArray(o.photos))for(const q of o.photos){if(q&&q.id&&typeof q.data==='string'&&DATA_IMG.test(q.data)&&!(await PH.rec('photo:'+q.id)))await PH.put(q.data,String(q.id))}
  const used=new Set();let added=0,merged=0;
  if(replace){[...layers].forEach(l=>removeLayerObj(l,false));await DB.clear();
   if(o.settings)try{for(const k in o.settings)if(k.startsWith('webgis_'))localStorage.setItem(k,String(o.settings[k]))}catch(_){}
   if(o.settings&&o.settings.webgis_bases)bsReload()}
  for(const l of good){
   const nm=String(l.name||'لایه'),user=!!l.user;
   if(!replace&&user){
    const ex=layers.find(x=>x.user&&x.name===nm);
    if(ex){const key=ft=>JSON.stringify(ft.geometry)+'|'+((ft.properties&&ft.properties['زمان'])||'');
     const have=new Set(ex.geo.features.map(key));let n=0;
     l.geo.features.forEach(ft=>{if(!have.has(key(ft))){ex.geo.features.push(ft);n++}});
     if(n){rebuild(ex);merged+=n}continue}}
   let id=(replace&&Number.isFinite(+l.id)&&!used.has(+l.id))?+l.id:++lid;used.add(id);lid=Math.max(lid,id);
   const sv={id,color:/^#[0-9a-f]{6}$/i.test(l.color)?l.color:'#1f6f5c',icon:ICONS[l.icon]?l.icon:'circle',on:l.on!==false,res:!!l.res,sym:cleanSym(l.sym),lab:cleanLab(l.lab)};
   const L_=mkLayer(nm,l.geo,user,sv);saveL(L_);added++}
  userL=layers.find(l=>l.user&&l.name==='نشانگرهای من')||null;editL=layers.find(l=>l.user&&l.name==='ویرایش‌ها')||null;
  renderList();bkInfo();PH.migAll().catch(()=>{});
  try{const b=L.featureGroup(layers.filter(l=>l.on).map(l=>l.lyr)).getBounds();if(b.isValid())map.fitBounds(b,{padding:[30,30]})}catch(_){}
  toast(`بازیابی شد: ${added} لایه جدید${merged?'، '+merged+' عارضه به لایه‌های کاربر اضافه شد':''}${bad?'، '+bad+' لایه نامعتبر رد شد':''}`,6000)
 }catch(err){toast('بازیابی ناموفق: '+err.message,7000)}};
