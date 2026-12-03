/* ---------- Geometry / topology scan + fix engine (pure functions, no map access) ---------- */
const FX_TYPES={
 range:{t:'مختصات خارج از بازه / جابه‌جایی طول و عرض',fix:true},
 dupv:{t:'رأس تکراری پشت‌سرهم',fix:true},
 short:{t:'خط یا چندضلعی با رأس ناکافی',fix:false},
 open:{t:'حلقه‌ی چندضلعی باز',fix:true},
 orient:{t:'جهت حلقه‌ی چندضلعی (RFC 7946)',fix:true},
 kink:{t:'چندضلعی خودتقاطع (پاپیونی)',fix:true},
 dangle:{t:'انتهای آویزان (نزدیک خط دیگر ولی وصل نیست)',fix:true},
 cross:{t:'تقاطع خطوط بدون Node',fix:true},
 dupline:{t:'خط تکراری',fix:true},
 overlap:{t:'هم‌پوشانی چندضلعی‌ها (فقط گزارش)',fix:false},
 duppt:{t:'نقطه‌ی تکراری (دو نقطه روی هم)',fix:false}};
const fxKM=111320;
const fxK=lat=>Math.max(.05,Math.cos(lat*Math.PI/180));
const fxD=(a,b)=>Math.hypot((b[0]-a[0])*fxK((a[1]+b[1])/2)*fxKM,(b[1]-a[1])*fxKM);
function fxSegInter(a,b,c,d){
 const r0=b[0]-a[0],r1=b[1]-a[1],s0=d[0]-c[0],s1=d[1]-c[1],den=r0*s1-r1*s0;
 if(Math.abs(den)<1e-20)return null;
 const t=((c[0]-a[0])*s1-(c[1]-a[1])*s0)/den,u=((c[0]-a[0])*r1-(c[1]-a[1])*r0)/den;
 return(t>1e-9&&t<1-1e-9&&u>1e-9&&u<1-1e-9)?[a[0]+t*r0,a[1]+t*r1]:null}
function fxNearSeg(p,a,b){ /* nearest point of segment ab to p (meters, local planar) */
 const k=fxK(p[1]),ax=(a[0]-p[0])*k*fxKM,ay=(a[1]-p[1])*fxKM,bx=(b[0]-p[0])*k*fxKM,by=(b[1]-p[1])*fxKM,dx=bx-ax,dy=by-ay,l2=dx*dx+dy*dy;
 let t=l2?(-(ax*dx+ay*dy))/l2:0;t=t<0?0:t>1?1:t;
 const x=ax+dx*t,y=ay+dy*t;return{d:Math.hypot(x,y),t,ll:[p[0]+x/(k*fxKM),p[1]+y/fxKM]}}
const fxSame=(a,b)=>Math.abs(a[0]-b[0])<1e-9&&Math.abs(a[1]-b[1])<1e-9;
function fxLines(g,o){ /* coordinate arrays of line parts (references, so fixes can edit in place) */
 if(!g)return o;
 if(g.type==='LineString')o.push(g.coordinates);else if(g.type==='MultiLineString')g.coordinates.forEach(c=>o.push(c));
 else if(g.type==='GeometryCollection')g.geometries.forEach(x=>fxLines(x,o));return o}
function fxRings(g,o){
 if(!g)return o;
 if(g.type==='Polygon')g.coordinates.forEach((r,i)=>o.push({r,hole:i>0,poly:g.coordinates}));
 else if(g.type==='MultiPolygon')g.coordinates.forEach(p=>p.forEach((r,i)=>o.push({r,hole:i>0,poly:p})));
 else if(g.type==='GeometryCollection')g.geometries.forEach(x=>fxRings(x,o));return o}
function fxAllCoords(g,fn){ /* visit every coordinate pair array (reference) */
 if(!g)return;const w=c=>{if(typeof c[0]==='number')fn(c);else c.forEach(w)};
 if(g.type==='GeometryCollection')g.geometries.forEach(x=>fxAllCoords(x,fn));else if(g.coordinates)w(g.coordinates)}
const fxArea=r=>{let s=0;for(let i=1;i<r.length;i++)s+=(r[i-1][0]*r[i][1]-r[i][0]*r[i-1][1]);return s/2};
function fxCenter(f){let sx=0,sy=0,n=0;fxAllCoords(f.geometry,c=>{sx+=c[0];sy+=c[1];n++});return n?[sx/n,sy/n]:[0,0]}
/* ---- scan ---- */
function fxScan(geo,opt){
 opt=Object.assign({endTol:1,types:null,targets:[],overlap:true},opt||{});
 const want=t=>!opt.types||opt.types.includes(t),out=[],add=(type,f,ll,extra)=>out.push(Object.assign({type,f,ll:ll||fxCenter(f)},extra||{}));
 const ptSeen=new Map();
 geo.features.forEach(f=>{
  const g=f.geometry;if(!g)return;
  /* duplicate points */
  if(want('duppt')&&(g.type==='Point'||g.type==='MultiPoint')){(g.type==='Point'?[g.coordinates]:g.coordinates).forEach(c=>{if(!c||!isFinite(c[0])||!isFinite(c[1]))return;const k=c[0].toFixed(7)+','+c[1].toFixed(7),o=ptSeen.get(k);if(o&&o!==f)add('duppt',f,c,{other:o});else if(!o)ptSeen.set(k,f)})}
  /* range / swapped */
  if(want('range')){let bad=null;fxAllCoords(g,c=>{if(!bad&&(!isFinite(c[0])||!isFinite(c[1])||Math.abs(c[0])>180||Math.abs(c[1])>90))bad=c});if(bad)add('range',f,[0,0],{c:bad})}
  /* duplicate vertices */
  if(want('dupv')){let n=0;const pts=[];fxLines(g,[]).forEach(c=>{for(let i=1;i<c.length;i++)if(fxSame(c[i-1],c[i])){n++;pts.push(c[i])}});fxRings(g,[]).forEach(o=>{for(let i=1;i<o.r.length;i++)if(fxSame(o.r[i-1],o.r[i])){n++;pts.push(o.r[i])}});if(n)add('dupv',f,pts[0],{n,pts})}
  /* too few vertices */
  if(want('short')){
   fxLines(g,[]).forEach(c=>{const d=c.filter((v,i)=>!i||!fxSame(c[i-1],v));if(d.length<2)add('short',f,c[0]||null)});
   fxRings(g,[]).forEach(o=>{if(!o.hole){const d=o.r.filter((v,i)=>!i||!fxSame(o.r[i-1],v));if(d.length<4)add('short',f,o.r[0]||null)}})}
  /* open ring / orientation */
  fxRings(g,[]).forEach(o=>{
   const r=o.r;if(r.length<3)return;
   const closed=fxSame(r[0],r[r.length-1]);
   if(!closed&&want('open'))add('open',f,r[0]);
   if(closed&&r.length>=4&&want('orient')){const a=fxArea(r);if(a!==0&&((!o.hole&&a<0)||(o.hole&&a>0)))add('orient',f,r[0])}});
  /* self-intersecting polygon */
  if(want('kink')&&typeof turf!=='undefined'&&turf.kinks){
   if(g.type==='Polygon'||g.type==='MultiPolygon'){try{const k=turf.kinks(f);if(k.features.length)add('kink',f,k.features[0].geometry.coordinates,{n:k.features.length,pts:k.features.map(x=>x.geometry.coordinates)})}catch(e){}}}
 });
 /* line topology: dangling ends / crossings / duplicates (same layer + optional targets) */
 const needLine=want('dangle')||want('cross')||want('dupline');
 if(needLine){
  const segs=[],parts=[];
  const addFC=(fc,own)=>fc.features.forEach(f=>fxLines(f.geometry,[]).forEach(c=>{if(c.length<2)return;const p={f,c,own,i:parts.length};parts.push(p);for(let i=1;i<c.length;i++)segs.push({a:c[i-1],b:c[i],p,i:i-1})}));
  addFC(geo,true);opt.targets.forEach(t=>addFC(t,false));
  if(parts.length){
   let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;segs.forEach(s=>{[s.a,s.b].forEach(v=>{if(v[0]<x0)x0=v[0];if(v[0]>x1)x1=v[0];if(v[1]<y0)y0=v[1];if(v[1]>y1)y1=v[1]})});
   const cell=Math.max((x1-x0)/300,(y1-y0)/300,1e-5),grid=new Map(),key=(i,j)=>i+','+j;
   segs.forEach((s,si)=>{const ax=Math.min(s.a[0],s.b[0]),bx=Math.max(s.a[0],s.b[0]),ay=Math.min(s.a[1],s.b[1]),by=Math.max(s.a[1],s.b[1]);
    for(let i=Math.floor((ax-x0)/cell);i<=Math.floor((bx-x0)/cell);i++)for(let j=Math.floor((ay-y0)/cell);j<=Math.floor((by-y0)/cell);j++){const k=key(i,j);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(si)}});
   /* dangling ends */
   if(want('dangle'))parts.forEach(p=>{
    if(!p.own)return;
    [0,p.c.length-1].forEach(ei=>{
     const e=p.c[ei];
     const ci=Math.floor((e[0]-x0)/cell),cj=Math.floor((e[1]-y0)/cell);let best=null,joined=false;
     const seen=new Set();
     for(let i=ci-1;i<=ci+1;i++)for(let j=cj-1;j<=cj+1;j++)(grid.get(key(i,j))||[]).forEach(si=>{
      if(seen.has(si))return;seen.add(si);const s=segs[si];if(s.p===p&&(s.i===ei||s.i===ei-1))return;
      const r=fxNearSeg(e,s.a,s.b);
      if(r.d<=0.02){joined=true;return}              /* already touches a vertex / lies on a line */
      if(r.d<=opt.endTol&&(!best||r.d<best.d))best={d:r.d,ll:r.ll,s}});
     if(!joined&&best)add('dangle',p.f,e,{part:p,ei,to:best.ll,d:best.d,target:best.s.p})})});
   /* crossings without node + duplicate lines */
   if(want('cross')||want('dupline')){
    const doneC=new Set();
    if(want('cross'))segs.forEach((s,si)=>{
     if(!s.p.own)return;
     const ax=Math.min(s.a[0],s.b[0]),bx=Math.max(s.a[0],s.b[0]),ay=Math.min(s.a[1],s.b[1]),by=Math.max(s.a[1],s.b[1]),seen=new Set();
     for(let i=Math.floor((ax-x0)/cell);i<=Math.floor((bx-x0)/cell);i++)for(let j=Math.floor((ay-y0)/cell);j<=Math.floor((by-y0)/cell);j++)(grid.get(key(i,j))||[]).forEach(ti=>{
      if(ti<=si||seen.has(ti))return;seen.add(ti);const t=segs[ti];if(t.p===s.p&&Math.abs(t.i-s.i)<2)return;
      const x=fxSegInter(s.a,s.b,t.a,t.b);if(!x)return;
      const k=si+':'+ti;if(doneC.has(k))return;doneC.add(k);
      add('cross',s.p.f,x,{x,pa:s.p,pb:t.p})})});
    if(want('dupline')){
     const sig=new Map();
     parts.forEach(p=>{if(!p.own)return;const a=p.c.map(v=>v[0].toFixed(7)+','+v[1].toFixed(7)).join(';'),b=p.c.slice().reverse().map(v=>v[0].toFixed(7)+','+v[1].toFixed(7)).join(';'),k=a<b?a:b;
      if(sig.has(k)&&sig.get(k).f!==p.f)add('dupline',p.f,p.c[0],{of:sig.get(k).f});else sig.set(k,p)})}}}}
 /* polygon overlaps (small layers only; report only) */
 if(want('overlap')&&opt.overlap&&typeof turf!=='undefined'&&turf.intersect){
  const polys=geo.features.filter(f=>f.geometry&&/Polygon/.test(f.geometry.type));
  if(polys.length>1&&polys.length<=250){
   for(let i=0;i<polys.length;i++)for(let j=i+1;j<polys.length;j++){
    try{const x=turf.intersect(polys[i],polys[j]);if(x&&turf.area(x)>0.5)add('overlap',polys[i],turf.centroid(x).geometry.coordinates,{other:polys[j],area:turf.area(x),shape:x.geometry})}catch(e){}}}}
 return out}
/* ---- fix: edits geometries in place; returns {fixed, touched:Set(of FeatureCollections), removed:[features]} ---- */
function fxApply(geo,issues,types,opt){
 opt=Object.assign({targetsFC:[]},opt||{});
 const ok=new Set(types),res={fixed:0,notes:[],touched:new Set()};
 const byType=t=>issues.filter(x=>x.type===t&&ok.has(t));
 /* 1. range / swapped */
 byType('range').forEach(x=>{const f=x.f;let any=false;fxAllCoords(f.geometry,c=>{if(Math.abs(c[0])<=90&&Math.abs(c[1])>90&&Math.abs(c[1])<=180){const t=c[0];c[0]=c[1];c[1]=t;any=true}});if(any){res.fixed++;res.touched.add(geo)}});
 /* 2. duplicate vertices (dedupe in place) */
 const dd=c=>{for(let i=c.length-1;i>0;i--)if(fxSame(c[i-1],c[i]))c.splice(i,1)};
 byType('dupv').forEach(x=>{fxLines(x.f.geometry,[]).forEach(dd);fxRings(x.f.geometry,[]).forEach(o=>{dd(o.r);if(o.r.length>1&&!fxSame(o.r[0],o.r[o.r.length-1]))o.r.push([o.r[0][0],o.r[0][1]])});res.fixed++;res.touched.add(geo)});
 /* 3. open rings */
 byType('open').forEach(x=>{fxRings(x.f.geometry,[]).forEach(o=>{if(o.r.length>=3&&!fxSame(o.r[0],o.r[o.r.length-1]))o.r.push([o.r[0][0],o.r[0][1]])});res.fixed++;res.touched.add(geo)});
 /* 4. orientation */
 byType('orient').forEach(x=>{fxRings(x.f.geometry,[]).forEach(o=>{if(o.r.length<4||!fxSame(o.r[0],o.r[o.r.length-1]))return;const a=fxArea(o.r);if((!o.hole&&a<0)||(o.hole&&a>0))o.r.reverse()});res.fixed++;res.touched.add(geo)});
 /* 5. kinks -> unkink (Polygon becomes MultiPolygon when needed) */
 if(ok.has('kink')&&typeof turf!=='undefined'&&turf.unkinkPolygon){
  const done=new Set();
  byType('kink').forEach(x=>{if(done.has(x.f))return;done.add(x.f);
   try{const u=turf.unkinkPolygon(x.f);if(u.features.length>1){x.f.geometry={type:'MultiPolygon',coordinates:u.features.map(p=>p.geometry.coordinates)};res.fixed++;res.touched.add(geo)}}catch(e){}})}
 /* 6. dangling ends -> snap to the line + create node */
 byType('dangle').forEach(x=>{
  const c=x.part.c,e=x.ei===0?0:c.length-1,to=[+x.to[0].toFixed(7),+x.to[1].toFixed(7)];
  c[e][0]=to[0];c[e][1]=to[1];
  fxNode(x.target.c,to);
  res.fixed++;res.touched.add(geo);if(!x.target.own)res.touched.add('other')});
 /* 7. crossings -> node in both lines */
 byType('cross').forEach(x=>{
  const p=[+x.x[0].toFixed(7),+x.x[1].toFixed(7)];
  const a=fxNode(x.pa.c,p),b=fxNode(x.pb.c,p);if(a||b){res.fixed++;res.touched.add(geo)}});
 /* 8. duplicate lines -> remove the later feature (only when every part is a duplicate) */
 const rm=new Set();byType('dupline').forEach(x=>rm.add(x.f));
 if(rm.size){geo.features=geo.features.filter(f=>!rm.has(f));res.fixed+=rm.size;res.touched.add(geo);res.removed=[...rm]}
 return res}
/* insert vertex p into polyline c at the segment it lies on (if no vertex there). returns true if inserted */
function fxNode(c,p){
 let best=null;
 for(let i=1;i<c.length;i++){const r=fxNearSeg(p,c[i-1],c[i]);if(!best||r.d<best.d)best={d:r.d,i,t:r.t}}
 if(!best||best.d>0.5)return false;
 if(fxD(c[best.i-1],p)<=0.03||fxD(c[best.i],p)<=0.03)return false;
 c.splice(best.i,0,[p[0],p[1]]);return true}
