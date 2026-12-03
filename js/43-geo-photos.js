/* ---------- عکس‌های دارای مختصات (EXIF GPS) → یک لایه‌ی نقطه‌ای؛ فایل‌های JPEG جداگانه یا یک ZIP از عکس‌ها ---------- */
/*PURE-BEGIN*/
/* خواندن EXIF از JPEG. خروجی: {lat,lon,alt,dir,time} یا null (EXIF/GPS ندارد). فقط روی ArrayBuffer کار می‌کند. */
function exifRead(buf){
 try{
  const v=new DataView(buf);if(v.byteLength<12||v.getUint16(0)!==0xFFD8)return null;
  let o=2,tiff=-1;
  while(o+4<v.byteLength){
   if(v.getUint8(o)!==0xFF){o++;continue}
   const mk=v.getUint8(o+1);if(mk===0xDA||mk===0xD9)break;
   if(mk===0xFF){o++;continue}
   const len=v.getUint16(o+2);
   if(mk===0xE1&&v.getUint32(o+4)===0x45786966&&v.getUint16(o+8)===0){tiff=o+10;break}
   o+=2+len}
  if(tiff<0)return null;
  const le=v.getUint16(tiff)===0x4949;
  const U16=p=>v.getUint16(p,le),U32=p=>v.getUint32(p,le);
  const SZ={1:1,2:1,3:2,4:4,5:8,7:1,9:4,10:8};
  const ifd=ptr=>{const m={},n=U16(tiff+ptr);
   for(let i=0;i<n;i++){const e=tiff+ptr+2+i*12,tag=U16(e),ty=U16(e+2),cnt=U32(e+4),sz=(SZ[ty]||1)*cnt;
    m[tag]={ty,cnt,pos:sz<=4?e+8:tiff+U32(e+8)}}
   return m};
  const rat=(pos,i)=>{const nu=U32(pos+i*8),de=U32(pos+i*8+4);return de?nu/de:NaN};
  const str=t=>{let s='';for(let i=0;i<t.cnt;i++){const c=v.getUint8(t.pos+i);if(!c)break;s+=String.fromCharCode(c)}return s};
  const ifd0=ifd(U32(tiff+4));
  let r={lat:null,lon:null,alt:null,dir:null,time:null};
  if(ifd0[0x8769]){try{const ex=ifd(U32(ifd0[0x8769].pos));const t=ex[0x9003]||ex[0x9004];if(t){const m=/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(str(t));if(m)r.time=`${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}:${m[6]}`}}catch(e){}}
  if(!r.time&&ifd0[0x0132]){const m=/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(str(ifd0[0x0132]));if(m)r.time=`${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}:${m[6]}`}
  if(!ifd0[0x8825])return r;
  const g=ifd(U32(ifd0[0x8825].pos));
  const dms=t=>{if(!t||t.cnt<3)return NaN;return rat(t.pos,0)+rat(t.pos,1)/60+rat(t.pos,2)/3600};
  if(g[2]&&g[4]){
   let la=dms(g[2]),lo=dms(g[4]);
   if(g[1]&&/S/i.test(str(g[1])))la=-la;
   if(g[3]&&/W/i.test(str(g[3])))lo=-lo;
   if(Number.isFinite(la)&&Number.isFinite(lo)&&Math.abs(la)<=90&&Math.abs(lo)<=180&&!(la===0&&lo===0)){r.lat=la;r.lon=lo}}
  if(g[6]){let a=rat(g[6].pos,0);if(Number.isFinite(a)){if(g[5]&&v.getUint8(g[5].pos)===1)a=-a;r.alt=a}}
  if(g[0x11]){const d=rat(g[0x11].pos,0);if(Number.isFinite(d))r.dir=d}
  return r}
 catch(e){return null}}
/*PURE-END*/
const GP_MAX=1000;
const gpIsJpg=n=>/\.jpe?g$/i.test(n);
function gpName(p){return String(p).split('/').pop()}
async function gpBuild(items,layerName){
 /* items: [{name, blob}] */
 const feats=[];let noGps=0,bad=0;const t0=Date.now();
 if(items.length>GP_MAX){toast(`حداکثر ${GP_MAX} عکس در هر بار بارگذاری می‌شود؛ ${items.length-GP_MAX} عکس آخر نادیده گرفته شد`,7000);items=items.slice(0,GP_MAX)}
 for(let i=0;i<items.length;i++){
  const it=items[i];
  if(i%5===0){toast(`در حال خواندن عکس‌ها: ${i+1} از ${items.length}`,1500);await new Promise(r=>setTimeout(r,0))}
  try{
   const ex=exifRead(await it.blob.arrayBuffer());
   if(!ex||ex.lat==null){noGps++;continue}
   const ref=await PH.put(await photoData(it.blob.type?it.blob:new Blob([it.blob],{type:'image/jpeg'}),1024,.7));
   const pr={'نام عکس':it.name};
   if(ex.time)pr['زمان عکس']=ex.time;
   pr['عرض']=+ex.lat.toFixed(7);pr['طول']=+ex.lon.toFixed(7);
   if(ex.alt!=null)pr['ارتفاع (متر)']=+ex.alt.toFixed(1);
   if(ex.dir!=null)pr['جهت (درجه)']=+ex.dir.toFixed(1);
   pr['عکس']=ref;
   feats.push({type:'Feature',properties:pr,geometry:{type:'Point',coordinates:[ex.lon,ex.lat]}})
  }catch(e){bad++}}
 if(!feats.length){
  toast(`در ${items.length} عکس هیچ مختصات جغرافیایی (GPS) پیدا نشد`+(bad?`؛ ${bad} فایل خوانده نشد`:'')+'. نکته: عکس‌هایی که از پیام‌رسان‌ها گرفته شده‌اند معمولاً مختصات ندارند و فرمت HEIC پشتیبانی نمی‌شود.',9000);return 0}
 feats.sort((a,b)=>String(a.properties['زمان عکس']||'').localeCompare(String(b.properties['زمان عکس']||''))||a.properties['نام عکس'].localeCompare(b.properties['نام عکس']));
 addLayer(layerName,{type:'FeatureCollection',features:feats});
 const rest=[];if(noGps)rest.push(`${noGps} عکس بدون مختصات نادیده گرفته شد`);if(bad)rest.push(`${bad} فایل خوانده نشد`);
 toast(`${feats.length} عکس دارای مختصات به‌صورت یک لایه‌ی نقطه‌ای بارگذاری شد`+(rest.length?' — '+rest.join('، '):''),9000);
 return feats.length}
/* چند فایل JPEG انتخاب‌شده → یک لایه */
async function photosLoad(files){
 const items=files.map(f=>({name:f.name,blob:f}));
 const nm=files.length===1?files[0].name.replace(/\.[^.]+$/,''):'عکس‌ها ('+files.length+')';
 return gpBuild(items,nm)}
/* ZIP: اگر شیپ‌فایل نداشته باشد و عکس داشته باشد، عکس‌ها گروهی یک لایه می‌شوند */
async function zipPhotos(z,f){
 const names=Object.keys(z.files).filter(n=>!z.files[n].dir&&!/(^|\/)(__MACOSX|\.)/.test(n)&&!/(^|\/)\./.test(n)&&gpIsJpg(n));
 if(!names.length)return false;
 toast(`در حال خواندن ${names.length} عکس از ZIP ...`,3000);await new Promise(r=>setTimeout(r,30));
 const items=[];
 for(const n of names.slice(0,GP_MAX+1)){items.push({name:gpName(n),blob:new Blob([await z.files[n].async('arraybuffer')],{type:'image/jpeg'})})}
 await gpBuild(items,f.name.replace(/\.zip$/i,'')+' (عکس‌ها)');return true}
/* ZIP: شیپ‌فایل و/یا عکس‌های JPEG */
async function zipOpen(f){
 const z=await JSZip.loadAsync(await f.arrayBuffer());
 const hasShp=shpGroup(Object.keys(z.files).filter(n=>!z.files[n].dir)).length>0;
 const photos=await zipPhotos(z,f);
 if(hasShp)await shpZipLoad(f,z);
 else if(!photos)throw new Error('داخل zip نه شیپ‌فایل (.shp) و نه عکس JPEG پیدا نشد')}
