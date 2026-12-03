/* ---------- MBTiles محلی ---------- */
const MBL={mb:null,layer:null,blob:null,src:null,name:'',hid:[]};
const mbLS={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const OPFS_NAME='local-map.mbtiles';
const mbMB=n=>n>=1073741824?(n/1073741824).toFixed(2)+' گیگابایت':(n/1048576).toFixed(0)+' مگابایت';
async function opfsDir(){return navigator.storage&&navigator.storage.getDirectory?await navigator.storage.getDirectory():null}
async function opfsFile(){try{const r=await opfsDir();return r?await(await r.getFileHandle(OPFS_NAME)).getFile():null}catch(e){return null}}
async function opfsDrop(){try{const r=await opfsDir();if(r)await r.removeEntry(OPFS_NAME)}catch(e){}}
function mbHint(on){const h=$('mbHint');if(!h)return;h.style.display=on?'block':'none';if(on&&$('mbHintTxt'))$('mbHintTxt').textContent='اینترنت قطع است و نقشه‌ی MBTiles ذخیره نشده؛ فایل MBTiles را بارگذاری کنید'}
function mbRender(){
 const i=$('mbInfo');if(!i)return;
 if(!MBL.mb){i.textContent='هنوز نقشه‌ای بارگذاری نشده است.';$('mbImp').disabled=true}
 else{const m=MBL.mb;i.innerHTML='<b>'+esc(m.name||MBL.name||'MBTiles')+'</b><br>فرمت: '+esc(m.format||'؟')+' — زوم '+m.minzoom+' تا '+m.maxzoom+' — حجم '+mbMB(m.size)+'<br>منبع: '+(MBL.src==='opfs'?'نسخه‌ی ذخیره‌شده در برنامه':'فایل انتخاب‌شده از گوشی (هر بار باید دوباره انتخاب شود)');
  $('mbImp').disabled=MBL.src!=='direct'}
 $('mbOp').value=mbLS.get('mbt_op')||1;$('mbFlip').checked=mbLS.get('mbt_flip')==='1'}
function mbMake(){
 if(MBL.layer){try{map.removeLayer(MBL.layer);ctl.removeLayer(MBL.layer)}catch(e){}}
 const flip=(MBL.mb.scheme==='xyz')!==(mbLS.get('mbt_flip')==='1');
 MBL.layer=MBT.makeLayer(MBL.mb,{opacity:+mbLS.get('mbt_op')||1,flip});
 MBL.layer.setZIndex(3);MBL.autoOn=false;
 /* با اینترنت فعال، MBTiles انتخاب‌شده نیست (از کنترل لایه‌ها قابل روشن‌کردن است)؛ بدون اینترنت خودکار انتخاب می‌شود */
 if(!navigator.onLine){MBL.layer.addTo(map);MBL.autoOn=true}
 ctl.addOverlay(MBL.layer,'نقشه MBTiles')}
const mbTileB=(z,x,row,flip)=>{const n=Math.pow(2,z),y=flip?row:n-1-row,lon=v=>v/n*360-180,lat=v=>Math.atan(Math.sinh(Math.PI*(1-2*v/n)))*180/Math.PI;return[[lat(y+1),lon(x)],[lat(y),lon(x+1)]]};
function mbRedraw(){setTimeout(()=>{if(MBL.layer&&map.hasLayer(MBL.layer)){try{MBL.layer.redraw()}catch(e){}}},80)}
/* نمایش فوری: نما را روی داده‌ی فایل می‌برد و زوم را داخل بازه‌ی فایل نگه می‌دارد (بدون نیاز به کلیک «موقعیت من») */
async function mbFit(){
 const m=MBL.mb;if(!m)return;
 let b=null;
 if(m.bounds)b=[[m.bounds[1],m.bounds[0]],[m.bounds[3],m.bounds[2]]];
 else if(m.center)map.setView([m.center[1],m.center[0]],Math.max(m.minzoom,Math.min(m.maxzoom,m.center[2]!=null?m.center[2]:m.minzoom)),{animate:false});
 else{try{const ft=await m.firstTile();if(ft)b=mbTileB(ft[0],ft[1],ft[2],MBL.layer&&MBL.layer.options.flip)}catch(e){}}
 if(b)map.fitBounds(b,{animate:false,maxZoom:Math.max(m.minzoom,Math.min(m.maxzoom,16))});
 else if(!m.center)toast('محدوده‌ی نقشه در فایل ثبت نشده؛ نقشه را به منطقه‌ی خود ببرید',6000);
 const z=map.getZoom(),z2=Math.min(Math.max(z,m.minzoom),m.maxzoom+6);
 if(z2!==z)map.setView(map.getCenter(),z2,{animate:false});
 mbRedraw()}
function mbEnsure(){
 const m=MBL.mb;if(!m)return;
 const z=map.getZoom();let out=z<m.minzoom||z>m.maxzoom+6;
 if(!out&&m.bounds)out=!L.latLngBounds([[m.bounds[1],m.bounds[0]],[m.bounds[3],m.bounds[2]]]).pad(.1).contains(map.getCenter());
 if(out)mbFit();else mbRedraw()}
/* وقتی اینترنت قطع است و MBTiles آماده است: نقشه‌های آنلاین موقتاً کنار می‌روند و MBTiles بلافاصله نمایش داده می‌شود؛ با برگشت اینترنت نقشه‌ی قبلی برمی‌گردد */
function mbAuto(){
 const off=!navigator.onLine;
 if(MBL.mb&&MBL.layer&&off){
  baseList.forEach(d=>{const l=baseL[d.id];if(l&&map.hasLayer(l)){map.removeLayer(l);if(!MBL.hid.includes(d.id))MBL.hid.push(d.id)}});
  if(!map.hasLayer(MBL.layer)){MBL.layer.addTo(map);MBL.autoOn=true}
  mbEnsure()}
 else if(MBL.layer&&!off&&MBL.autoOn){try{map.removeLayer(MBL.layer)}catch(e){}MBL.autoOn=false;MBL.hid.forEach(id=>{const l=baseL[id];if(l&&!map.hasLayer(l))l.addTo(map)});MBL.hid=[];mbRedraw()}
 else if(MBL.hid.length&&(!off||!MBL.mb)){MBL.hid.forEach(id=>{const l=baseL[id];if(l&&!map.hasLayer(l))l.addTo(map)});MBL.hid=[];mbRedraw()}
 mbHint(off&&!MBL.mb)}
addEventListener('offline',mbAuto);addEventListener('online',mbAuto);
async function mbUse(blob,src,name,noFit){
 const mb=await MBT.open(blob);
 MBL.mb=mb;MBL.blob=blob;MBL.src=src;MBL.name=name||blob.name||'';
 mbMake();mbRender();
 if(noFit)mbEnsure();else await mbFit();
 mbAuto()}
$('mbPick').onclick=()=>{$('mbFile').value='';$('mbFile').click()};
$('mbHintBtn').onclick=()=>$('mbPick').onclick();
$('mbFile').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{toast('در حال خواندن فهرست فایل ...',2500);await mbUse(f,'direct',f.name);toast(navigator.onLine?'نقشه بارگذاری شد؛ با اینترنت فعال از «کنترل لایه‌ها» قابل انتخاب است':'نقشه بارگذاری شد',5000)}
 catch(err){toast('❌ '+err.message,9000)}};
$('mbFit').onclick=()=>{if(!MBL.mb)return toast('ابتدا فایل MBTiles را انتخاب کنید');mbFit()};
$('mbOp').oninput=e=>{mbLS.set('mbt_op',e.target.value);if(MBL.layer)MBL.layer.setOpacity(+e.target.value)};
$('mbFlip').onchange=e=>{mbLS.set('mbt_flip',e.target.checked?'1':'0');if(MBL.mb){mbMake();mbRedraw()}};
$('mbImp').onclick=async()=>{
 if(!MBL.blob||MBL.src!=='direct')return toast('ابتدا فایل را از گوشی انتخاب کنید');
 const f=MBL.blob,dir=await opfsDir();
 if(!dir)return toast('این مرورگر حافظه‌ی داخلی برنامه (OPFS) را پشتیبانی نمی‌کند؛ از روش انتخاب فایل در هر بار استفاده کنید',8000);
 try{const e=await navigator.storage.estimate();if(e.quota&&e.quota-e.usage<f.size*1.05)return toast('فضای کافی نیست: نیاز '+mbMB(f.size)+'، فضای آزاد برنامه '+mbMB(Math.max(0,e.quota-e.usage)),9000)}catch(_){}
 if(!await dlg('فایل ('+mbMB(f.size)+') یک‌بار در حافظه‌ی برنامه کپی می‌شود و به همان اندازه فضا می‌گیرد. چند دقیقه طول می‌کشد؛ صفحه را نبندید. ادامه؟'))return;
 const bar=$('mbBar'),txt=$('mbTxt');bar.style.display='';bar.max=f.size;bar.value=0;$('mbImp').disabled=true;
 let w=null;
 try{
  if(navigator.storage.persist)navigator.storage.persist();
  await opfsDrop();
  const fh=await dir.getFileHandle(OPFS_NAME,{create:true});
  if(!fh.createWritable)throw new Error('این مرورگر نوشتن در حافظه‌ی برنامه را پشتیبانی نمی‌کند');
  w=await fh.createWritable();const rd=f.stream().getReader();let done=0;
  for(;;){const r=await rd.read();if(r.done)break;await w.write(r.value);done+=r.value.length;bar.value=done;txt.textContent=mbMB(done)+' از '+mbMB(f.size)+' ('+Math.round(done/f.size*100)+'٪)'}
  await w.close();w=null;
  const nf=await opfsFile();if(!nf||nf.size!==f.size)throw new Error('اندازه‌ی فایل کپی‌شده با اصل یکسان نیست');
  await mbUse(nf,'opfs',MBL.name,true);txt.textContent='';bar.style.display='none';toast('فایل در حافظه‌ی برنامه ذخیره شد؛ دفعه‌ی بعد خودکار باز می‌شود',6000)
 }catch(err){try{if(w)await w.abort()}catch(_){}await opfsDrop();bar.style.display='none';txt.textContent='';mbRender();toast('❌ ذخیره ناموفق: '+err.message,9000)}};
$('mbDel').onclick=async()=>{
 const f=await opfsFile();if(!f)return toast('نسخه‌ی ذخیره‌شده‌ای وجود ندارد');
 if(!await dlg('نسخه‌ی ذخیره‌شده‌ی نقشه ('+mbMB(f.size)+') از حافظه‌ی برنامه حذف شود؟ فایل اصلی گوشی دست‌نخورده می‌ماند.'))return;
 await opfsDrop();
 if(MBL.src==='opfs'){try{map.removeLayer(MBL.layer);ctl.removeLayer(MBL.layer)}catch(e){}MBL.mb=MBL.layer=MBL.blob=null;MBL.src=null}
 mbRender();mbAuto();toast('حذف شد')};
(async()=>{
 const f=await opfsFile();
 if(f){try{await mbUse(f,'opfs','',true)}catch(e){toast('❌ نسخه‌ی ذخیره‌شده خوانده نشد: '+e.message,9000);mbAuto()}}
 else mbAuto()})();


function updNet(){const o=navigator.onLine;$('net').textContent=o?'آنلاین':'آفلاین';$('net').className='pill'+(o?'':' off')}
addEventListener('online',updNet);addEventListener('offline',updNet);updNet();

function fmtPt(lat,lon){
 if($('fmt').value==='utm'){const u=UTM.fwd(lat,lon);return `E ${u.E.toFixed(0)}  N ${u.N.toFixed(0)}  (39N)`}
 return `${lat.toFixed(5)}, ${lon.toFixed(5)}`}
function updCoord(){const e=$('coord');if(e){const c=map.getCenter();e.textContent=fmtPt(c.lat,c.lng)}}
map.on('move',updCoord);updCoord();
