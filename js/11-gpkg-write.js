/* ---------- GeoPackage writer (pure JS SQLite file builder: no WASM, no CDN) ---------- */
function gpkgWrite(items){
 /* items: [{name, geo:FeatureCollection}] -> Uint8Array (.gpkg, GPKG 1.2, EPSG:4326) */
 const PS=4096,U=PS,te=new TextEncoder(),pages=[null];  // pages[0] reserved for page 1
 const vint=n=>{ // SQLite varint (n is a non-negative safe integer)
  if(n<128)return[n];
  const a=[];let hi=n;
  const lo=[];while(hi>0){lo.unshift(hi%128);hi=Math.floor(hi/128)}
  for(let i=0;i<lo.length;i++)a.push(i<lo.length-1?lo[i]|128:lo[i]);return a};
 const cat=arr=>{let n=0;arr.forEach(a=>n+=a.length);const o=new Uint8Array(n);let p=0;arr.forEach(a=>{o.set(a,p);p+=a.length});return o};
 const be=(n,len)=>{const a=new Uint8Array(len);for(let i=len-1;i>=0;i--){a[i]=n&255;n=Math.floor(n/256)}return a};
 /* record: values -> bytes. v: null | integer | float | string | Uint8Array */
 const rec=vals=>{
  const ty=[],body=[];
  vals.forEach(v=>{
   if(v===null||v===undefined){ty.push(0);body.push(new Uint8Array(0))}
   else if(v instanceof Uint8Array){ty.push(12+2*v.length);body.push(v)}
   else if(typeof v==='number'||typeof v==='boolean'){
    if(typeof v==='boolean')v=v?1:0;
    if(Number.isInteger(v)&&Math.abs(v)<=2147483647){
     if(v===0){ty.push(8);body.push(new Uint8Array(0))}
     else if(v===1){ty.push(9);body.push(new Uint8Array(0))}
     else{const n=Math.abs(v)<128?1:Math.abs(v)<32768?2:4,a=new Uint8Array(n);let x=v<0?v+Math.pow(2,8*n):v;for(let i=n-1;i>=0;i--){a[i]=x%256;x=Math.floor(x/256)}
      ty.push(n===1?1:n===2?2:4);body.push(a)}}
    else{const a=new Uint8Array(8);new DataView(a.buffer).setFloat64(0,v,false);ty.push(7);body.push(a)}}
   else{const b=te.encode(String(v));ty.push(13+2*b.length);body.push(b)}});
  const th=[];ty.forEach(t=>vint(t).forEach(x=>th.push(x)));
  let hl=th.length+1;if(hl>127){hl=th.length+2}
  return cat([new Uint8Array(vint(hl)),new Uint8Array(th),...body])};
 const newPage=()=>{pages.push(null);return pages.length}; // returns page number (1-based)
 const setPage=(no,u8)=>{pages[no-1]=u8};
 /* ---- b-tree (table) builder; rootNo fixed when given (page 1 for sqlite_master) ---- */
 function buildTable(rows,rootNo){
  // rows: [{rid, p:Uint8Array}] sorted by rid
  const X=U-35,M=Math.floor((U-12)*32/255)-23;
  const mkCell=r=>{
   const P=r.p.length;let local=P,ovf=null;
   if(P>X){let K=M+((P-M)%(U-4));if(K>X)K=M;local=K;
    // overflow chain
    let off=K,first=0,prev=0;
    const chunks=[];while(off<P){chunks.push(r.p.subarray(off,Math.min(P,off+U-4)));off+=U-4}
    const nos=chunks.map(()=>newPage());
    chunks.forEach((c,i)=>{const pg=new Uint8Array(PS);pg.set(be(i<chunks.length-1?nos[i+1]:0,4),0);pg.set(c,4);setPage(nos[i],pg)});
    ovf=nos[0]}
   const head=[...vint(P),...vint(r.rid)];
   return cat([new Uint8Array(head),r.p.subarray(0,local),ovf?be(ovf,4):new Uint8Array(0)])};
  const writeLeaf=(cells,no,off)=>{
   const pg=new Uint8Array(PS);let end=PS;const ptrs=[];
   cells.forEach(c=>{end-=c.length;pg.set(c,end);ptrs.push(end)});
   pg[off]=0x0d;pg.set(be(0,2),off+1);pg.set(be(cells.length,2),off+3);pg.set(be(end,2),off+5);pg[off+7]=0;
   ptrs.forEach((p,i)=>pg.set(be(p,2),off+8+2*i));setPage(no,pg)};
  const CAP=rootNo===1?PS-110:PS;
  const fits=(cells,off)=>{let n=off+8;cells.forEach(c=>n+=c.length+2);return n<=CAP};
  const cells=rows.map(mkCell);
  // split into leaves
  const leaves=[];let cur=[],curRid=[];
  const lim=(off)=>off;
  const single=()=>{return fits(cells,rootNo===1?100:0)};
  if(!cells.length){const no=rootNo||newPage();writeLeaf([],no,no===1?100:0);return no}
  if(single()){const no=rootNo||newPage();writeLeaf(cells,no,no===1?100:0);return no}
  cells.forEach((c,i)=>{
   if(cur.length&&!fits(cur.concat([c]),0)){leaves.push({cells:cur,max:curRid[curRid.length-1]});cur=[];curRid=[]}
   cur.push(c);curRid.push(rows[i].rid)});
  if(cur.length)leaves.push({cells:cur,max:curRid[curRid.length-1]});
  let level=leaves.map(l=>{const no=newPage();writeLeaf(l.cells,no,0);return{no,max:l.max}});
  while(true){
   // interior pages: each cell = left child ptr(4) + rid varint; last child is rightmost pointer
   const isRoot=cl=>false;
   const groups=[];let g=[];let size=12;
   level.forEach((ch,i)=>{
    const csz=4+vint(ch.max).length+2;
    if(g.length>=2&&size+csz>PS-110){groups.push(g);g=[];size=12}
    g.push(ch);size+=csz});
   if(g.length)groups.push(g);
   // a group needs >=2 children (n-1 cells + right pointer); merge a 1-child tail into previous
   if(groups.length>1&&groups[groups.length-1].length===1){const t=groups.pop()[0];groups[groups.length-1].push(t)}
   const lastLevel=groups.length===1;
   const next=groups.map((grp,gi)=>{
    const no=(lastLevel&&rootNo)?rootNo:newPage(),off=(no===1)?100:0,pg=new Uint8Array(PS);
    const cs=[];grp.slice(0,-1).forEach(ch=>cs.push(cat([be(ch.no,4),new Uint8Array(vint(ch.max))])));
    let end=PS;const ptrs=[];cs.forEach(c=>{end-=c.length;pg.set(c,end);ptrs.push(end)});
    pg[off]=0x05;pg.set(be(0,2),off+1);pg.set(be(cs.length,2),off+3);pg.set(be(end,2),off+5);pg[off+7]=0;
    pg.set(be(grp[grp.length-1].no,4),off+8);
    ptrs.forEach((p,i)=>pg.set(be(p,2),off+12+2*i));setPage(no,pg);
    return{no,max:grp[grp.length-1].max}});
   if(lastLevel)return next[0].no;
   level=next}}
 /* ---- GeoPackage content ---- */
 const q=s=>'"'+String(s).replace(/"/g,'""')+'"';
 const f64=(dv,o,v)=>dv.setFloat64(o,v,true);
 const FAM={Point:'POINT',MultiPoint:'POINT',LineString:'LINESTRING',MultiLineString:'LINESTRING',Polygon:'POLYGON',MultiPolygon:'POLYGON'};
 function wkb(g,multi){ // g GeoJSON geometry -> Uint8Array (WKB LE). multi: promote to Multi*
  const out=[];
  const hdr=t=>{const a=new Uint8Array(5);a[0]=1;new DataView(a.buffer).setUint32(1,t,true);return a};
  const u32=n=>{const a=new Uint8Array(4);new DataView(a.buffer).setUint32(0,n,true);return a};
  const pt=c=>{const a=new Uint8Array(16);const dv=new DataView(a.buffer);f64(dv,0,c[0]);f64(dv,8,c[1]);return a};
  const ring=r=>cat([u32(r.length),...r.map(pt)]);
  const one=(type,c)=>{
   if(type==='Point')return cat([hdr(1),pt(c)]);
   if(type==='LineString')return cat([hdr(2),ring(c)]);
   return cat([hdr(3),u32(c.length),...c.map(ring)])};
  let t=g.type,c=g.coordinates;
  if(/^Multi/.test(t)){const b=t.slice(5);return cat([hdr({Point:4,LineString:5,Polygon:6}[b]),u32(c.length),...c.map(x=>one(b,x))])}
  if(multi)return cat([hdr({Point:4,LineString:5,Polygon:6}[t]),u32(1),one(t,c)]);
  return one(t,c)}
 const bboxG=g=>{let a=180,b=90,c=-180,d=-90,n=0;
  const w=x=>{if(typeof x[0]==='number'){n++;if(x[0]<a)a=x[0];if(x[0]>c)c=x[0];if(x[1]<b)b=x[1];if(x[1]>d)d=x[1]}else x.forEach(w)};
  w(g.coordinates);return n?[a,b,c,d]:null};
 function gpGeom(g,multi){
  const w=wkb(g,multi);const bb=bboxG(g);
  if(g.type==='Point'||!bb){const h=new Uint8Array(8);h[0]=0x47;h[1]=0x50;h[2]=0;h[3]=1;new DataView(h.buffer).setInt32(4,4326,true);return cat([h,w])}
  const h=new Uint8Array(40),dv=new DataView(h.buffer);h[0]=0x47;h[1]=0x50;h[2]=0;h[3]=0x03;dv.setInt32(4,4326,true);
  f64(dv,8,bb[0]);f64(dv,16,bb[2]);f64(dv,24,bb[1]);f64(dv,32,bb[3]);return cat([h,w])}
 const sysRows=[], master=[];   // master: [type,name,tbl,rootpage,sql]
 const mk=(name,sql,rows)=>{const root=buildTable(rows.map((v,i)=>({rid:i+1,p:rec(v)})));master.push(['table',name,name,root,sql])};
 const WGS='GEOGCS["WGS 84",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563,AUTHORITY["EPSG","7030"]],AUTHORITY["EPSG","6326"]],PRIMEM["Greenwich",0,AUTHORITY["EPSG","8901"]],UNIT["degree",0.0174532925199433,AUTHORITY["EPSG","9122"]],AUTHORITY["EPSG","4326"]]';
 mk('gpkg_spatial_ref_sys','CREATE TABLE gpkg_spatial_ref_sys (srs_name TEXT NOT NULL, srs_id INTEGER NOT NULL, organization TEXT NOT NULL, organization_coordsys_id INTEGER NOT NULL, definition TEXT NOT NULL, description TEXT)',
  [['WGS 84 geodetic',4326,'EPSG',4326,WGS,'longitude/latitude coordinates in decimal degrees on the WGS 84 spheroid'],
   ['Undefined Cartesian SRS',-1,'NONE',-1,'undefined','undefined Cartesian coordinate reference system'],
   ['Undefined geographic SRS',0,'NONE',0,'undefined','undefined geographic coordinate reference system']]);
 const now=new Date().toISOString().replace(/\.\d+Z$/,'.000Z');
 const contents=[],gcols=[];let seq=0;
 const used=new Set();
 items.forEach(it=>{
  const groups={POINT:[],LINESTRING:[],POLYGON:[]};
  it.geo.features.forEach(f=>{
   const walk=g=>{if(!g)return;if(g.type==='GeometryCollection')return g.geometries.forEach(walk);
    const k=FAM[g.type];if(k)groups[k].push({g,p:f.properties||{}})};
   walk(f.geometry)});
  [['POINT','points','نقطه'],['LINESTRING','lines','خط'],['POLYGON','polygons','چندضلعی']].forEach(([fam,sfx,fa])=>{
   const arr=groups[fam];if(!arr.length)return;
   seq++;const tn='layer_'+String(seq).padStart(2,'0')+'_'+sfx;
   const allSingle=arr.every(x=>x.g.type===({POINT:'Point',LINESTRING:'LineString',POLYGON:'Polygon'})[fam]),multi=!allSingle;
   const gtn=(multi?'MULTI':'')+fam;
   // columns: union of property keys, typed
   const cols=[],seen=new Set(['fid','geom']),map={};
   arr.forEach(x=>{for(const k in x.p){if(map[k]===undefined){let n=k,i=1;while(seen.has(n.toLowerCase()))n=k+'_'+(++i);seen.add(n.toLowerCase());map[k]=cols.length;cols.push({k,n,t:'INTEGER'})}}});
   cols.forEach(c=>{let anyV=false,allInt=true,allNum=true;
    arr.forEach(x=>{const v=x.p[c.k];if(v===undefined||v===null||v==='')return;anyV=true;
     if(typeof v==='number'&&isFinite(v)){if(!Number.isInteger(v)||Math.abs(v)>2147483647)allInt=false}else if(typeof v==='boolean'){}else{allNum=false}});
    c.t=!anyV?'TEXT':allNum?(allInt?'INTEGER':'REAL'):'TEXT'});
   const sql=`CREATE TABLE ${q(tn)} (fid INTEGER PRIMARY KEY NOT NULL, geom ${gtn}${cols.map(c=>', '+q(c.n)+' '+c.t).join('')})`.replace(' AUTOINCREMENT','');
   const rows=[];let bb=[180,90,-180,-90];
   arr.forEach(x=>{
    const gb=gpGeom(x.g,multi);
    {const b=bboxG(x.g);if(b)bb=[Math.min(bb[0],b[0]),Math.min(bb[1],b[1]),Math.max(bb[2],b[2]),Math.max(bb[3],b[3])]}
    const r=[null,gb];
    cols.forEach(c=>{let v=x.p[c.k];
     if(v===undefined||v===null||v==='')r.push(null);
     else if(c.t==='TEXT')r.push(typeof v==='object'?JSON.stringify(v):String(v));
     else r.push(+v)});
    rows.push(r)});
   const root=buildTable(rows.map((v,i)=>({rid:i+1,p:rec(v)})));
   master.push(['table',tn,tn,root,sql]);
   let idn=it.name+' ('+fa+')';while(used.has(idn))idn+='_';used.add(idn);
   contents.push([tn,'features',idn,'GeoNegar export',now,bb[0],bb[1],bb[2],bb[3],4326]);
   gcols.push([tn,'geom',gtn,4326,0,0])})});
 mk('gpkg_contents','CREATE TABLE gpkg_contents (table_name TEXT NOT NULL, data_type TEXT NOT NULL, identifier TEXT, description TEXT DEFAULT \'\', last_change DATETIME NOT NULL, min_x DOUBLE, min_y DOUBLE, max_x DOUBLE, max_y DOUBLE, srs_id INTEGER)',contents);
 mk('gpkg_geometry_columns','CREATE TABLE gpkg_geometry_columns (table_name TEXT NOT NULL, column_name TEXT NOT NULL, geometry_type_name TEXT NOT NULL, srs_id INTEGER NOT NULL, z TINYINT NOT NULL, m TINYINT NOT NULL)',gcols);
 if(!contents.length)throw new Error('عارضه‌ای برای خروجی GeoPackage وجود ندارد');
 // sqlite_master on page 1 (b-tree root fixed at page 1)
 const mrows=master.map((m,i)=>({rid:i+1,p:rec(m)}));
 buildTable(mrows,1);
 // page 1 header
 const p1=pages[0],dv=new DataView(p1.buffer),total=pages.length;
 te.encode('SQLite format 3\0').forEach((b,i)=>p1[i]=b);
 dv.setUint16(16,PS);p1[18]=1;p1[19]=1;p1[20]=0;p1[21]=64;p1[22]=32;p1[23]=32;
 dv.setUint32(24,1);dv.setUint32(28,total);dv.setUint32(32,0);dv.setUint32(36,0);dv.setUint32(40,1);dv.setUint32(44,4);dv.setUint32(48,0);dv.setUint32(52,0);dv.setUint32(56,1);
 dv.setUint32(60,10200);dv.setUint32(64,0);dv.setUint32(68,0x47504B47);dv.setUint32(92,1);dv.setUint32(96,3045001);
 const out=new Uint8Array(total*PS);pages.forEach((p,i)=>{if(!p)throw new Error('internal: empty page '+(i+1));out.set(p,i*PS)});
 return out}
