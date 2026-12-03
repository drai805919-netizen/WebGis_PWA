/* ---------- GeoPackage reader (pure JS SQLite parser, no WASM / no CDN) ---------- */
function gpkgRead(buf,opt){
 opt=opt||{};const CAP=opt.cap||300000;
 const u8=new Uint8Array(buf),dv=new DataView(buf);
 if(u8.length<100||String.fromCharCode.apply(null,u8.subarray(0,15))!=='SQLite format 3')throw new Error('فایل GeoPackage/SQLite معتبر نیست');
 let ps=dv.getUint16(16);if(ps===1)ps=65536;
 const U=ps-u8[20],td=new TextDecoder('utf-8'),enc=dv.getUint32(56);
 if(enc>1)throw new Error('کدگذاری متن پایگاه‌داده UTF-8 نیست');
 let vl=0;
 const vi=(a,o)=>{let v=0;for(let i=0;i<8;i++){const b=a[o+i];v=v*128+(b&127);if(b<128){vl=i+1;return v}}v=v*256+a[o+8];vl=9;return v};
 const pay=(o,P,X)=>{
  let loc=P;
  if(P>X){const M=Math.floor((U-12)*32/255)-23,K=M+((P-M)%(U-4));loc=K<=X?K:M}
  if(loc===P)return u8.subarray(o,o+P);
  const out=new Uint8Array(P);out.set(u8.subarray(o,o+loc));
  let pos=loc,pg=dv.getUint32(o+loc);
  while(pos<P&&pg){const b=(pg-1)*ps;if(b+ps>u8.length)throw new Error('صفحه سرریز خراب است');const n=Math.min(U-4,P-pos);out.set(u8.subarray(b+4,b+4+n),pos);pos+=n;pg=dv.getUint32(b)}
  return out};
 const dec=p=>{
  const dp=new DataView(p.buffer,p.byteOffset,p.byteLength),hl=vi(p,0);let o=vl;const ty=[];
  while(o<hl){ty.push(vi(p,o));o+=vl}
  let d=hl;const row=new Array(ty.length);
  for(let k=0;k<ty.length;k++){const t=ty[k];
   if(t===0)row[k]=null;
   else if(t<=6){const n=[0,1,2,3,4,6,8][t];let v;
    if(n===8)v=Number(dp.getBigInt64(d));
    else{v=0;for(let i=0;i<n;i++)v=v*256+p[d+i];const lim=Math.pow(2,8*n-1);if(v>=lim)v-=lim*2}
    row[k]=v;d+=n}
   else if(t===7){row[k]=dp.getFloat64(d);d+=8}
   else if(t===8)row[k]=0;else if(t===9)row[k]=1;
   else if(t>=12){const bl=(t&1)?(t-13)/2:(t-12)/2;row[k]=(t&1)?td.decode(p.subarray(d,d+bl)):p.subarray(d,d+bl);d+=bl}
   else row[k]=null}
  return row};
 const walk=(pg,cb,dep)=>{
  if((dep||0)>40||pg<1||pg*ps>u8.length+ps)throw new Error('ساختار پایگاه‌داده خراب است');
  const base=(pg-1)*ps,o=base+(pg===1?100:0),t=u8[o],n=dv.getUint16(o+3);
  if(t===0x0d){const X=U-35;
   for(let i=0;i<n;i++){let c=base+dv.getUint16(o+8+2*i);const P=vi(u8,c);c+=vl;const rid=vi(u8,c);c+=vl;cb(rid,pay(c,P,X))}}
  else if(t===0x05){
   for(let i=0;i<n;i++)walk(dv.getUint32(base+dv.getUint16(o+12+2*i)),cb,(dep||0)+1);
   walk(dv.getUint32(o+8),cb,(dep||0)+1)}
  else throw new Error('نوع صفحه پایگاه‌داده پشتیبانی نمی‌شود ('+t+')')};
 const parseCols=sql=>{
  const a=sql.indexOf('('),b=sql.lastIndexOf(')'),body=sql.slice(a+1,b),parts=[];let d=0,cur='',q='';
  for(const ch of body){
   if(q){cur+=ch;if(ch===q)q='';continue}
   if(ch==='"'||ch==="'"||ch==='`'){q=ch;cur+=ch;continue}
   if(ch==='(')d++;if(ch===')')d--;
   if(ch===','&&d===0){parts.push(cur);cur=''}else cur+=ch}
  parts.push(cur);const cols=[];
  parts.forEach(x=>{x=x.trim();if(!x||/^(constraint|primary|unique|foreign|check)\b/i.test(x))return;
   const m=x.match(/^("(?:[^"]|"")+"|`[^`]+`|\[[^\]]+\]|\S+)\s*([\s\S]*)$/);if(!m)return;
   const name=m[1].replace(/^["`\[]|["`\]]$/g,'').replace(/""/g,'"'),rest=m[2]||'';
   cols.push({name,pk:/primary\s+key/i.test(rest)&&/^integer\b/i.test(rest)})});
  return cols};
 const master={};
 walk(1,(rid,p)=>{const r=dec(p);if(r[0]==='table'&&r[3]>0)master[r[1]]={root:r[3],cols:parseCols(r[4]||'')}});
 const readTable=(name,cb)=>{const t=master[name];if(!t)return;const pk=t.cols.findIndex(c=>c.pk);
  walk(t.root,(rid,p)=>{const r=dec(p);if(pk>=0&&r[pk]===null)r[pk]=rid;cb(r)})};
 const asObjs=name=>{const o=[],cols=master[name].cols;readTable(name,r=>{const x={};cols.forEach((c,i)=>x[c.name]=r[i]);o.push(x)});return o};
 if(!master.gpkg_contents||!master.gpkg_geometry_columns)throw new Error('این فایل SQLite است ولی ساختار GeoPackage ندارد');
 const contents=asObjs('gpkg_contents').filter(x=>x.data_type==='features'),gcol={};
 asObjs('gpkg_geometry_columns').forEach(x=>gcol[x.table_name]=x);
 const makeTf=srs=>{
  srs=+srs;const r7=v=>Math.round(v*1e7)/1e7;
  if(srs===3857||srs===900913||srs===3785){const R=20037508.342789244;return(x,y)=>[r7(x*180/R),r7(Math.atan(Math.exp(y*Math.PI/R))*360/Math.PI-90)]}
  if((srs>=32601&&srs<=32660)||(srs>=32701&&srs<=32760)){const z=srs%100,south=srs>=32700;
   return(x,y)=>{const z0=UTM.Z;UTM.Z=z;try{const r=UTM.inv(x,south?y-1e7:y);return[r7(r.lon),r7(r.lat)]}finally{UTM.Z=z0}}}
  if(srs===4326||srs===4258||srs===4269||srs===4979||srs===0||srs===-1||isNaN(srs))return(x,y)=>[r7(x),r7(y)];
  throw new Error('سیستم مختصات EPSG:'+srs+' پشتیبانی نمی‌شود؛ در QGIS لایه را با WGS84 (EPSG:4326) ذخیره کنید')};
 const wkb=(b,start,tf)=>{
  const dw=new DataView(b.buffer,b.byteOffset,b.byteLength);let o=start;
  const rd=()=>{
   const le=b[o]===1;o++;const raw=dw.getUint32(o,le);o+=4;
   let t=raw&0x0fffffff,z=(raw&0x80000000)!==0,m=(raw&0x40000000)!==0;
   if(t>=3000){z=m=true;t-=3000}else if(t>=2000){m=true;t-=2000}else if(t>=1000){z=true;t-=1000}
   if((raw&0x20000000)!==0)o+=4;
   const nd=2+(z?1:0)+(m?1:0);
   const pt=()=>{const x=dw.getFloat64(o,le),y=dw.getFloat64(o+8,le);o+=8*nd;if(!isFinite(x)||!isFinite(y))return null;return tf(x,y)};
   const ring=()=>{const n=dw.getUint32(o,le);o+=4;const a=[];for(let i=0;i<n;i++){const p=pt();if(p)a.push(p)}return a};
   const sub=()=>{const n=dw.getUint32(o,le);o+=4;const a=[];for(let i=0;i<n;i++)a.push(rd());return a};
   if(t===1){const p=pt();return p?{type:'Point',coordinates:p}:null}
   if(t===2)return{type:'LineString',coordinates:ring()};
   if(t===3){const n=dw.getUint32(o,le);o+=4;const a=[];for(let i=0;i<n;i++)a.push(ring());return{type:'Polygon',coordinates:a}}
   if(t===4){const g=sub().filter(x=>x&&x.type==='Point');return{type:'MultiPoint',coordinates:g.map(x=>x.coordinates)}}
   if(t===5){const g=sub().filter(Boolean);return{type:'MultiLineString',coordinates:g.map(x=>x.coordinates)}}
   if(t===6){const g=sub().filter(Boolean);return{type:'MultiPolygon',coordinates:g.map(x=>x.coordinates)}}
   if(t===7)return{type:'GeometryCollection',geometries:sub().filter(Boolean)};
   throw new Error('نوع هندسه '+t+' پشتیبانی نمی‌شود')};
  return rd()};
 const gpGeom=(b,tf)=>{
  if(!b||b.length<9||b[0]!==0x47||b[1]!==0x50)return null;
  const fl=b[3];if((fl>>4)&1)return null;
  const el=[0,32,48,48,64][(fl>>1)&7];if(el===undefined)return null;
  return wkb(b,8+el,tf)};
 const out=[],warn=[],STOP={};
 for(const c of contents){
  const g=gcol[c.table_name],t=master[c.table_name];
  if(!g||!t)continue;
  const tf=makeTf(g.srs_id!=null?g.srs_id:c.srs_id),cols=t.cols,gi=cols.findIndex(x=>x.name===g.column_name),feats=[];
  let nul=0,capped=false;
  try{readTable(c.table_name,r=>{
   if(feats.length>=CAP){capped=true;throw STOP}
   let geom=null;try{geom=gpGeom(r[gi],tf)}catch(e){geom=null}
   if(!geom){nul++;return}
   const p={};for(let i=0;i<cols.length;i++){if(i===gi)continue;const v=r[i];if(v instanceof Uint8Array)continue;p[cols[i].name]=v===null?'':v}
   feats.push({type:'Feature',properties:p,geometry:geom})})}
  catch(e){if(e!==STOP)throw e}
  if(nul)warn.push(`«${c.identifier||c.table_name}»: ${nul} عارضه بدون هندسه نادیده گرفته شد`);
  if(capped)warn.push(`«${c.identifier||c.table_name}»: فقط ${CAP} عارضه اول خوانده شد`);
  if(feats.length)out.push({name:c.identifier||c.table_name,table:c.table_name,srs:g.srs_id,geo:{type:'FeatureCollection',features:feats}})}
 return{layers:out,warn}}
