/* ---------- Shapefile: .shp + .dbf (+ .prj, .cpg) or a .zip containing them -> GeoJSON layer(s) ---------- */
const SHP_BASE={1:1,11:1,21:1,3:3,13:3,23:3,5:5,15:5,25:5,8:8,18:8,28:8};
function shpRingArea(r){let a=0;for(let i=0;i<r.length-1;i++)a+=r[i][0]*r[i+1][1]-r[i+1][0]*r[i][1];return a/2}
function shpInRing(p,r){let s=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])s=!s}return s}
function shpPolys(rings){
 const outers=[],holes=[];
 rings.forEach(r=>{if(r.length<4)return;(shpRingArea(r)<=0?outers:holes).push(r)});
 if(!outers.length&&!holes.length)return null;
 if(!outers.length)holes.splice(0).forEach(h=>outers.push(h.slice().reverse()));
 const polys=outers.map(r=>[r.slice().reverse()]);
 holes.forEach(h=>{
  let best=-1,ba=Infinity;
  outers.forEach((o,i)=>{if(h.slice(0,3).some(pt=>shpInRing(pt,o))){const a=Math.abs(shpRingArea(o));if(a<ba){ba=a;best=i}}});
  const hr=h.slice().reverse();if(best>=0)polys[best].push(hr);else polys.push([hr])});
 return polys.length===1?{type:'Polygon',coordinates:polys[0]}:{type:'MultiPolygon',coordinates:polys}}
/* ArrayBuffer -> {type, geoms:[GeoJSON geometry | null]} (raw coordinates, 2D only) */
function shpRead(buf){
 const dv=new DataView(buf),len=buf.byteLength;
 if(len<100||dv.getInt32(0,false)!==9994)throw new Error('فایل .shp معتبر نیست');
 const fileType=dv.getInt32(32,true),geoms=[];let o=100,skipped=0;
 while(o+8<=len){
  const cl=dv.getInt32(o+4,false)*2;o+=8;const end=o+cl;if(cl<4||end>len)break;
  const t=dv.getInt32(o,true),b=SHP_BASE[t];let g=null;
  if(t===0){g=null}
  else if(!b){skipped++}
  else if(b===1){g={type:'Point',coordinates:[dv.getFloat64(o+4,true),dv.getFloat64(o+12,true)]}}
  else if(b===8){const n=dv.getInt32(o+36,true),c=[];for(let i=0;i<n;i++)c.push([dv.getFloat64(o+40+16*i,true),dv.getFloat64(o+48+16*i,true)]);g=n?(n===1?{type:'Point',coordinates:c[0]}:{type:'MultiPoint',coordinates:c}):null}
  else{
   const np=dv.getInt32(o+36,true),n=dv.getInt32(o+40,true),parts=[];
   for(let i=0;i<np;i++)parts.push(dv.getInt32(o+44+4*i,true));
   const pb=o+44+4*np,pts=[];for(let i=0;i<n;i++)pts.push([dv.getFloat64(pb+16*i,true),dv.getFloat64(pb+16*i+8,true)]);
   const rings=parts.map((s,i)=>pts.slice(s,i+1<np?parts[i+1]:n)).filter(r=>r.length);
   if(b===3){const ls=rings.filter(r=>r.length>1);g=!ls.length?null:ls.length===1?{type:'LineString',coordinates:ls[0]}:{type:'MultiLineString',coordinates:ls}}
   else g=shpPolys(rings)}
  geoms.push(g);o=end}
 return{type:fileType,geoms,skipped}}
function dbfEncoding(cpg,u8,start){
 const c=String(cpg||'').trim().toUpperCase();
 if(c){if(/UTF-?8|65001/.test(c))return'utf-8';if(/1256|ARABIC/.test(c))return'windows-1256';if(/1252|LATIN1|ISO-?8859-1/.test(c))return'windows-1252'}
 try{new TextDecoder('utf-8',{fatal:true}).decode(u8.subarray(start));return'utf-8'}catch(e){return'windows-1256'}}
/* ArrayBuffer -> {fields:[names], rows:[object|null(deleted)]} */
function dbfRead(buf,cpg){
 const dv=new DataView(buf),u8=new Uint8Array(buf);
 if(buf.byteLength<33)throw new Error('فایل .dbf معتبر نیست');
 const n=dv.getUint32(4,true),hl=dv.getUint16(8,true),rl=dv.getUint16(10,true),enc=dbfEncoding(cpg,u8,hl),dec=new TextDecoder(enc);
 const fields=[];
 for(let o=32;o+32<=hl&&u8[o]!==0x0D;o+=32){
  let e=o;while(e<o+11&&u8[e])e++;
  fields.push({name:dec.decode(u8.subarray(o,e)).trim()||('F'+(fields.length+1)),type:String.fromCharCode(u8[o+11]),len:u8[o+16]})}
 const seen=new Set();fields.forEach(f=>{let nm=f.name,k=2;while(seen.has(nm))nm=f.name+'_'+(k++);seen.add(nm);f.name=nm});
 const rows=[];
 for(let i=0;i<n;i++){
  const p=hl+i*rl;if(p+rl>buf.byteLength)break;
  if(u8[p]===0x2A){rows.push(null);continue}
  let q=p+1;const r={};
  fields.forEach(f=>{
   const raw=dec.decode(u8.subarray(q,q+f.len));q+=f.len;let v=raw.replace(/\0/g,'').trim();
   if(f.type==='N'||f.type==='F'){v=v===''||/^\*+$/.test(v)?null:(isFinite(+v)?+v:v)}
   else if(f.type==='D'){v=/^\d{8}$/.test(v)?v.slice(0,4)+'-'+v.slice(4,6)+'-'+v.slice(6,8):(v||null)}
   else if(f.type==='L'){v=/^[TtYy]$/.test(v)?true:/^[FfNn]$/.test(v)?false:null}
   else if(f.type==='M'||f.type==='B'||f.type==='G'||f.type==='P'){v=''}
   r[f.name]=v});
  rows.push(r)}
 return{fields:fields.map(f=>f.name),rows}}
/* .prj text -> coordinate system info */
function prjInfo(txt){
 const t=String(txt||'').toUpperCase().replace(/\s+/g,' ');
 if(!t.trim())return{kind:'none'};
 if(!/^PROJCS|^PROJCRS|PROJCS\[|PROJCRS\[/.test(t))return{kind:'geo',warn:/ED_?1950|EUROPEAN_DATUM|ED50/.test(t)?'datum':''};
 const warn=/ED_?1950|EUROPEAN_DATUM|ED50|NAHRWAN|CLARKE/.test(t)?'datum':'';
 let m=/UTM[_ ]ZONE[_ ]?(\d{1,2})\s*([NS])?/.exec(t)||/UTM[_ ]?(\d{1,2})\s*([NS])\b/.exec(t);
 if(m)return{kind:'utm',zone:+m[1],south:m[2]==='S'||/SOUTH/.test(t.slice(m.index,m.index+30)),warn};
 m=/AUTHORITY\["EPSG","(32[67]\d\d)"\]\s*\]\s*$/.exec(t)||/EPSG","(32[67]\d\d)"/.exec(t);
 if(m){const c=+m[1];if((c>=32601&&c<=32660)||(c>=32701&&c<=32760))return{kind:'utm',zone:c%100,south:c>=32700,warn}}
 if(/MERCATOR_AUXILIARY_SPHERE|WEB_MERCATOR|PSEUDO[-_ ]MERCATOR|EPSG","3857"|900913/.test(t))return{kind:'merc',warn};
 m=/TRANSVERSE_MERCATOR/.test(t)&&/CENTRAL_MERIDIAN"?,\s*(-?[\d.]+)/.exec(t);
 const k0=/SCALE_FACTOR"?,\s*([\d.]+)/.exec(t);
 if(m&&k0&&Math.abs(+k0[1]-.9996)<1e-6&&/FALSE_EASTING"?,\s*500000/.test(t)){const cm=+m[1],z=Math.round((cm+183)/6);if(z>=1&&z<=60)return{kind:'utm',zone:z,south:/FALSE_NORTHING"?,\s*10000000/.test(t),warn}}
 const nm=/PROJCS\["([^"]+)"/.exec(t);
 return{kind:'unknown',name:nm?nm[1]:'نامشخص'}}
function shpTf(info,utm){
 const r7=v=>Math.round(v*1e7)/1e7;
 if(info.kind==='utm')return(x,y)=>{const z0=utm.Z;utm.Z=info.zone;try{const r=utm.inv(x,info.south?y-1e7:y);return[r7(r.lon),r7(r.lat)]}finally{utm.Z=z0}};
 if(info.kind==='merc'){const R=20037508.342789244;return(x,y)=>[r7(x*180/R),r7(Math.atan(Math.exp(y*Math.PI/R))*360/Math.PI-90)]}
 return(x,y)=>[r7(x),r7(y)]}
function shpBBox(geoms){let a=1/0,b=1/0,c=-1/0,d=-1/0,n=0;
 const w=x=>{if(typeof x[0]==='number'){n++;if(x[0]<a)a=x[0];if(x[0]>c)c=x[0];if(x[1]<b)b=x[1];if(x[1]>d)d=x[1]}else x.forEach(w)};
 geoms.forEach(g=>{if(g)w(g.coordinates)});return n?[a,b,c,d]:null}
/* {shp:ArrayBuffer, dbf?:ArrayBuffer, prj?:string, cpg?:string} -> {geo, info:string} */
function shpToGeo(parts,utm){
 const sh=shpRead(parts.shp);
 if(!sh.geoms.length)throw new Error('هیچ عارضه‌ای در شیپ‌فایل نیست');
 if(sh.geoms.length>500000)throw new Error('بیش از ۵۰۰ هزار عارضه؛ لایه را در QGIS برش دهید');
 const db=parts.dbf?dbfRead(parts.dbf,parts.cpg):null;
 let pi=prjInfo(parts.prj),note=[];
 if(pi.kind==='unknown')throw new Error('سیستم مختصات «'+pi.name+'» پشتیبانی نمی‌شود؛ در QGIS لایه را با WGS84 یا UTM ذخیره کنید');
 const bb=shpBBox(sh.geoms);if(!bb)throw new Error('هندسه‌ی معتبری در شیپ‌فایل پیدا نشد');
 const deg=Math.abs(bb[0])<=180&&Math.abs(bb[2])<=180&&Math.abs(bb[1])<=90&&Math.abs(bb[3])<=90;
 if(pi.kind==='none'){
  if(deg)pi={kind:'geo'};
  else if(bb[0]>=1e5&&bb[2]<=9e5&&bb[1]>=0&&bb[3]<=1e7){pi={kind:'utm',zone:39,south:false};note.push('فایل .prj نبود؛ مختصات UTM زون 39N فرض شد')}
  else throw new Error('فایل .prj نیست و سیستم مختصات از روی اعداد قابل حدس نیست')}
 if(pi.kind==='geo'&&!deg)throw new Error('مختصات خارج از محدوده درجه است ولی .prj جغرافیایی است');
 if(pi.warn==='datum')note.push('datum غیر از WGS84 (مثل ED50)؛ ممکن است تا چند ده متر جابه‌جایی داشته باشد');
 if(sh.skipped)note.push(sh.skipped+' عارضه‌ی نوع MultiPatch نادیده گرفته شد');
 const tf=shpTf(pi,utm),mapC=c=>typeof c[0]==='number'?tf(c[0],c[1]):c.map(mapC);
 const feats=[];let nullG=0;
 sh.geoms.forEach((g,i)=>{
  const row=db?db.rows[i]:{};if(db&&row===null)return;
  if(!g){nullG++;return}
  feats.push({type:'Feature',properties:row||{},geometry:{type:g.type,coordinates:mapC(g.coordinates)}})});
 if(!feats.length)throw new Error('هیچ عارضه‌ی دارای هندسه پیدا نشد');
 if(nullG)note.push(nullG+' رکورد بدون هندسه نادیده گرفته شد');
 const kind={utm:'UTM زون '+pi.zone+(pi.south?'S':'N')+' ← WGS84',merc:'Web Mercator ← WGS84',geo:'درجه (WGS84)'}[pi.kind];
 return{geo:{type:'FeatureCollection',features:feats},info:feats.length+' عارضه ('+kind+')'+(note.length?' | '+note.join(' | '):'')}}
/* group zip entries -> [{base, shp, dbf, prj, cpg}] (names compared case-insensitively) */
function shpGroup(names){
 const g={};
 names.forEach(n=>{const m=/^(.*)\.(shp|dbf|prj|cpg)$/i.exec(n);if(!m||/(^|\/)__MACOSX\//.test(n)||/(^|\/)\._/.test(n))return;
  const k=m[1].toLowerCase();(g[k]=g[k]||{base:m[1].split('/').pop()})[m[2].toLowerCase()]=n});
 return Object.values(g).filter(x=>x.shp)}
async function shpZipLoad(f,zz){
 const z=zz||await JSZip.loadAsync(await f.arrayBuffer());
 const groups=shpGroup(Object.keys(z.files).filter(n=>!z.files[n].dir));
 if(!groups.length)throw new Error('داخل zip فایل .shp پیدا نشد');
 let ok=0,lastErr=null;
 for(const g of groups){
  try{
   const parts={shp:await z.files[g.shp].async('arraybuffer'),dbf:g.dbf?await z.files[g.dbf].async('arraybuffer'):null,prj:g.prj?await z.files[g.prj].async('string'):'',cpg:g.cpg?await z.files[g.cpg].async('string'):''};
   const r=shpToGeo(parts,UTM);checkCoords(r.geo);
   const nm=groups.length>1?f.name.replace(/\.zip$/i,'')+' – '+g.base:f.name;
   addLayer(nm,r.geo);toast(nm+': '+r.info,7000);ok++
  }catch(e){lastErr=new Error(g.base+': '+e.message);toast(lastErr.message,7000)}}
 if(!ok&&lastErr)throw lastErr}
async function shpLoadLoose(o,key){
 try{
  if(!o.shp)throw new Error('همراه فایل‌های .dbf/.prj باید فایل .shp هم انتخاب شود');
  const r=shpToGeo({shp:await o.shp.arrayBuffer(),dbf:o.dbf?await o.dbf.arrayBuffer():null,prj:o.prj?await o.prj.text():'',cpg:o.cpg?await o.cpg.text():''},UTM);
  checkCoords(r.geo);addLayer(o.shp.name,r.geo);toast(o.shp.name+': '+r.info+(o.dbf?'':' | بدون .dbf (بدون ستون مشخصات)'),7000)
 }catch(e){toast(key+': '+e.message,7000)}}
