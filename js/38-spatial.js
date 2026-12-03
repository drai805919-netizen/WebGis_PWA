/* ---------- Spatial tools engine: Select By Attribute / Select By Location / Join attributes by location (summary) ---------- */
const dg=s=>String(s).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const nfa=s=>String(s).replace(/ي/g,'ی').replace(/ك/g,'ک').trim();
const nrm=v=>dg(v).trim().replace(/٫/g,'.');
const numOf=v=>typeof v==='number'?v:parseFloat(nrm(v));
const isNum=v=>typeof v==='number'?isFinite(v):typeof v==='string'&&/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(nrm(v));

/* ----- SQL-like expression: "Population" > 100000 AND "Name" LIKE '%Rasht%' ----- */
const SQL_KW=new Set(['AND','OR','NOT','LIKE','ILIKE','IN','IS','NULL','TRUE','FALSE','BETWEEN']);
function sqlTok(src){
 const t=[];let i=0;const n=src.length;
 while(i<n){
  const c=src[i];
  if(/\s/.test(c)){i++;continue}
  if(c==='"'||c==='['){
   const close=c==='"'?'"':']';let j=i+1,s='';
   while(j<n){if(src[j]===close){if(close==='"'&&src[j+1]==='"'){s+='"';j+=2;continue}break}s+=src[j++]}
   if(j>=n)throw new Error('نام ستون بسته نشده است');
   t.push({k:'id',v:s});i=j+1;continue}
  if(c==="'"){
   let j=i+1,s='';
   while(j<n){if(src[j]==="'"){if(src[j+1]==="'"){s+="'";j+=2;continue}break}s+=src[j++]}
   if(j>=n)throw new Error('متن (داخل «\'») بسته نشده است');
   t.push({k:'str',v:s});i=j+1;continue}
  const m2=src.substr(i,2);
  if(m2==='<>'||m2==='!='||m2==='>='||m2==='<='||m2==='=='){t.push({k:'op',v:m2==='!='?'<>':m2==='=='?'=':m2});i+=2;continue}
  if('=<>+-*/(),'.includes(c)){t.push({k:'op',v:c});i++;continue}
  const rest=src.slice(i);
  const mn=/^[0-9۰-۹٠-٩]+(?:[.٫][0-9۰-۹٠-٩]+)?(?:[eE][+-]?\d+)?/.exec(rest);
  if(mn){t.push({k:'num',v:parseFloat(dg(mn[0]).replace('٫','.'))});i+=mn[0].length;continue}
  const mw=/^[A-Za-z_\u0600-\u06FF][A-Za-z0-9_\u0600-\u06FF.]*/.exec(rest);
  if(mw){const w=mw[0],u=w.toUpperCase();t.push(SQL_KW.has(u)?{k:'kw',v:u}:{k:'id',v:w,bare:true});i+=w.length;continue}
  throw new Error('نویسه‌ی نامعتبر «'+c+'» در فرمول');
 }
 return t}
const likeCache=new Map();
function likeV(a,b){
 if(a==null||b==null)return false;
 let re=likeCache.get(b);
 if(!re){const p=nfa(String(b)).replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/%/g,'[\\s\\S]*').replace(/_/g,'[\\s\\S]');re=new RegExp('^'+p+'$','i');if(likeCache.size>500)likeCache.clear();likeCache.set(b,re)}
 return re.test(nfa(String(a)))}
function cmpV(a,b,op){
 if(a==null||b==null)return false;
 let x,y;
 if(isNum(a)&&isNum(b)){x=numOf(a);y=numOf(b)}else{x=nfa(String(a));y=nfa(String(b))}
 switch(op){case'=':return x===y;case'<>':return x!==y;case'<':return x<y;case'>':return x>y;case'<=':return x<=y;case'>=':return x>=y}
 return false}
const SQL_FN={
 UPPER:v=>v==null?null:String(v).toUpperCase(),LOWER:v=>v==null?null:String(v).toLowerCase(),
 LENGTH:v=>v==null?null:String(v).length,TRIM:v=>v==null?null:String(v).trim(),
 ABS:v=>v==null||!isNum(v)?null:Math.abs(numOf(v)),
 ROUND:(v,d)=>v==null||!isNum(v)?null:+numOf(v).toFixed(d==null?0:numOf(d))};
function sqlCompile(src,fields){
 const T=sqlTok(src);let p=0;
 const isKw=v=>T[p]&&T[p].k==='kw'&&T[p].v===v;
 const isOp=v=>T[p]&&T[p].k==='op'&&T[p].v===v;
 const fmap=new Map();fields.forEach(f=>{fmap.set(f,f);const l=f.toLowerCase();if(!fmap.has(l))fmap.set(l,f)});
 const resolve=nm=>fmap.get(nm)||fmap.get(nm.toLowerCase())||null;
 const truthy=v=>v===true||(v!=null&&typeof v!=='boolean'&&v!==''&&v!==0&&v!=='0'&&v!=='false');
 function orE(){let a=andE();while(isKw('OR')){p++;const b=andE(),x=a;a=f=>truthy(x(f))||truthy(b(f))}return a}
 function andE(){let a=notE();while(isKw('AND')){p++;const b=notE(),x=a;a=f=>truthy(x(f))&&truthy(b(f))}return a}
 function notE(){if(isKw('NOT')){p++;const e=notE();return f=>!truthy(e(f))}return cmpE()}
 function cmpE(){
  const a=addE();
  if(T[p]&&T[p].k==='op'&&['=','<>','<','>','<=','>='].includes(T[p].v)){const op=T[p++].v,b=addE();return f=>cmpV(a(f),b(f),op)}
  let neg=false;
  if(isKw('NOT')){const nx=T[p+1];if(nx&&nx.k==='kw'&&['LIKE','ILIKE','IN','BETWEEN'].includes(nx.v)){p++;neg=true}}
  if(isKw('LIKE')||isKw('ILIKE')){p++;const b=addE(),r=f=>likeV(a(f),b(f));return neg?f=>!r(f):r}
  if(isKw('IN')){
   p++;if(!isOp('('))throw new Error('بعد از IN باید پرانتز باز بیاید');p++;
   const L=[];for(;;){L.push(addE());if(isOp(','))p++;else break}
   if(!isOp(')'))throw new Error('پرانتز IN بسته نشده است');p++;
   const r=f=>{const v=a(f);return v!=null&&L.some(e=>cmpV(v,e(f),'='))};return neg?f=>!r(f):r}
  if(isKw('BETWEEN')){
   p++;const lo=addE();if(!isKw('AND'))throw new Error('BETWEEN باید با AND کامل شود');p++;const hi=addE();
   const r=f=>{const v=a(f);return cmpV(v,lo(f),'>=')&&cmpV(v,hi(f),'<=')};return neg?f=>!r(f):r}
  if(isKw('IS')){
   p++;let n2=false;if(isKw('NOT')){p++;n2=true}
   if(!isKw('NULL'))throw new Error('بعد از IS باید NULL بیاید');p++;
   return f=>{const v=a(f),e=v==null||v==='';return n2?!e:e}}
  return a}
 function addE(){
  let a=mulE();
  while(isOp('+')||isOp('-')){
   const o=T[p++].v,b=mulE(),x=a;
   a=o==='+'?f=>{const u=x(f),v=b(f);if(u==null||v==null)return null;return isNum(u)&&isNum(v)?numOf(u)+numOf(v):String(u)+String(v)}
    :f=>{const u=x(f),v=b(f);return u==null||v==null||!isNum(u)||!isNum(v)?null:numOf(u)-numOf(v)}}
  return a}
 function mulE(){
  let a=unE();
  while(isOp('*')||isOp('/')){
   const o=T[p++].v,b=unE(),x=a;
   a=f=>{const u=x(f),v=b(f);if(u==null||v==null||!isNum(u)||!isNum(v))return null;const y=numOf(v);return o==='*'?numOf(u)*y:(y===0?null:numOf(u)/y)}}
  return a}
 function unE(){if(isOp('-')){p++;const e=unE();return f=>{const v=e(f);return v==null||!isNum(v)?null:-numOf(v)}}return prim()}
 function prim(){
  const t=T[p++];if(!t)throw new Error('فرمول ناقص است');
  if(t.k==='num')return()=>t.v;
  if(t.k==='str'){const s=t.v;return()=>s}
  if(t.k==='kw'){
   if(t.v==='NULL')return()=>null;if(t.v==='TRUE')return()=>true;if(t.v==='FALSE')return()=>false;
   throw new Error('کلمه‌ی «'+t.v+'» در این جا معنی ندارد')}
  if(t.k==='op'&&t.v==='('){const e=orE();if(!isOp(')'))throw new Error('پرانتز بسته نشده است');p++;return e}
  if(t.k==='id'){
   if(t.bare&&isOp('(')&&SQL_FN[t.v.toUpperCase()]){
    p++;const A=[];
    if(!isOp(')'))for(;;){A.push(orE());if(isOp(','))p++;else break}
    if(!isOp(')'))throw new Error('پرانتز تابع بسته نشده است');p++;
    const fn=SQL_FN[t.v.toUpperCase()];return f=>fn(...A.map(e=>e(f)))}
   const nm=resolve(t.v);
   if(nm==null)throw new Error('ستونی با نام «'+t.v+'» در این لایه پیدا نشد');
   return f=>{const v=(f.properties||{})[nm];return v===undefined?null:v}}
  throw new Error('عبارت نامعتبر در فرمول')}
 if(!T.length)throw new Error('فرمول خالی است');
 const e=orE();
 if(p<T.length)throw new Error('بخش اضافی در پایان فرمول: «'+T[p].v+'»');
 return f=>truthy(e(f))}

/* ----- geometry predicates on projected parts {pts,lines,polys} (uses gProj/gParts/gLines/gBox/gDist/segPt/inPoly) ----- */
const EPS=1e-6;
const PE=polys=>({pts:[],lines:[],polys});
function ptOnLine(p,l){if(l.length===1)return Math.hypot(p[0]-l[0][0],p[1]-l[0][1])<=EPS;for(let i=1;i<l.length;i++)if(segPt(p,l[i-1],l[i]).d2<=EPS*EPS)return true;return false}
function ptOnBoundary(p,P){for(const l of gLines(P))if(ptOnLine(p,l))return true;for(const q of P.pts)if(Math.hypot(p[0]-q[0],p[1]-q[1])<=EPS)return true;return false}
const ptInPolys=(p,P)=>P.polys.some(pl=>inPoly(p,pl));
const inclB=(p,P)=>ptInPolys(p,P)||ptOnBoundary(p,P);
const strictIn=(p,P)=>ptInPolys(p,P)&&!ptOnBoundary(p,PE(P.polys));
const isEnd=(p,l)=>Math.hypot(p[0]-l[0][0],p[1]-l[0][1])<=EPS||Math.hypot(p[0]-l[l.length-1][0],p[1]-l[l.length-1][1])<=EPS;
function segT(a,b,c,d){
 const r=[b[0]-a[0],b[1]-a[1]],s=[d[0]-c[0],d[1]-c[1]],den=r[0]*s[1]-r[1]*s[0],qp=[c[0]-a[0],c[1]-a[1]];
 if(Math.abs(den)<1e-12){
  const rr=r[0]*r[0]+r[1]*r[1];if(!rr)return[];
  const cr=qp[0]*r[1]-qp[1]*r[0];if(Math.abs(cr)>1e-9*Math.max(1,Math.sqrt(rr)))return[];
  const t0=(qp[0]*r[0]+qp[1]*r[1])/rr,t1=t0+(s[0]*r[0]+s[1]*r[1])/rr,lo=Math.max(0,Math.min(t0,t1)),hi=Math.min(1,Math.max(t0,t1));
  if(hi<lo-1e-12)return[];return hi-lo<1e-12?[lo]:[lo,hi]}
 const t=(qp[0]*s[1]-qp[1]*s[0])/den,u=(qp[0]*r[1]-qp[1]*r[0])/den;
 return(t>=-1e-9&&t<=1+1e-9&&u>=-1e-9&&u<=1+1e-9)?[Math.min(1,Math.max(0,t))]:[]}
function splitTs(a,b,Ls){
 const ts=[0,1];
 for(const l of Ls)for(let j=1;j<l.length;j++)for(const x of segT(a,b,l[j-1],l[j]))if(x>1e-9&&x<1-1e-9)ts.push(x);
 return ts.sort((u,v)=>u-v)}
function sampleLine(l,Ls,out){
 for(const q of l)out.push(q);
 for(let i=1;i<l.length;i++){
  const a=l[i-1],b=l[i],ts=splitTs(a,b,Ls);
  for(let k=1;k<ts.length;k++)if(ts[k]-ts[k-1]>1e-9){const t=(ts[k]+ts[k-1])/2;out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}}}
function segProper(a,b,c,d){
 const o=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
 const d1=o(c,d,a),d2=o(c,d,b),d3=o(a,b,c),d4=o(a,b,d);
 return((d1>0&&d2<0)||(d1<0&&d2>0))&&((d3>0&&d4<0)||(d3<0&&d4>0))}
function linesCross(LA,LB){
 for(const la of LA)for(let i=1;i<la.length;i++)for(const lb of LB)for(let j=1;j<lb.length;j++)if(segProper(la[i-1],la[i],lb[j-1],lb[j]))return true;
 return false}
function linesCollinear(LA,LB){
 for(const la of LA)for(let i=1;i<la.length;i++){
  const a=la[i-1],b=la[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
  for(const lb of LB)for(let j=1;j<lb.length;j++){const ts=segT(a,b,lb[j-1],lb[j]);if(ts.length===2&&Math.abs(ts[1]-ts[0])*L>1e-4)return true}}
 return false}
const pInter=(A,B)=>gDist(A,B,EPS).d<=EPS;
function pWithin(A,B){
 if(!A.pts.length&&!A.lines.length&&!A.polys.length)return false;
 if(A.polys.length&&!B.polys.length)return false;
 if(A.lines.length&&!B.lines.length&&!B.polys.length)return false;
 const LB=gLines(B);
 for(const p of A.pts)if(!inclB(p,B))return false;
 const S=[];A.lines.forEach(l=>sampleLine(l,LB,S));A.polys.forEach(pl=>pl.forEach(r=>sampleLine(r,LB,S)));
 for(const p of S)if(!inclB(p,B))return false;
 if(A.polys.length&&B.polys.length)for(const pb of B.polys)for(let h=1;h<pb.length;h++){const hv=pb[h][0];if(A.polys.some(pa=>inPoly(hv,pa))&&!ptOnBoundary(hv,PE(A.polys)))return false}
 return true}
function polyInterOverlap(A,B){
 for(const pa of A.polys)for(const pb of B.polys){
  const PA=PE([pa]),PB=PE([pb]),sa=[],sb=[];
  pa.forEach(r=>sampleLine(r,gLines(PB),sa));pb.forEach(r=>sampleLine(r,gLines(PA),sb));
  if(sa.some(p=>inPoly(p,pb)&&!ptOnBoundary(p,PB)))return true;
  if(sb.some(p=>inPoly(p,pa)&&!ptOnBoundary(p,PA)))return true;
  if(linesCross(gLines(PA),gLines(PB)))return true;
  if(sa.every(p=>ptOnBoundary(p,PB))&&sb.every(p=>ptOnBoundary(p,PA)))return true}
 return false}
const lineInPoly=(Lg,Pg,mode)=>{ /* mode 'any' → some part strictly inside ; returns {ins,out} */
 const r={ins:false,out:false};if(!Lg.lines.length||!Pg.polys.length)return r;
 const LB=gLines(PE(Pg.polys)),S=[],PP=PE(Pg.polys);Lg.lines.forEach(l=>sampleLine(l,LB,S));
 for(const p of S){if(ptOnBoundary(p,PP))continue;if(ptInPolys(p,Pg))r.ins=true;else r.out=true}
 return r};
function interiorsMeet(A,B){
 if(A.polys.length&&B.polys.length&&polyInterOverlap(A,B))return true;
 if(lineInPoly(A,B).ins||lineInPoly(B,A).ins)return true;
 const ppt=(Pt,Pg)=>Pt.pts.some(p=>strictIn(p,Pg));
 if(ppt(A,B)||ppt(B,A))return true;
 if(A.lines.length&&B.lines.length&&(linesCross(A.lines,B.lines)||linesCollinear(A.lines,B.lines)))return true;
 const pl=(Pt,Ln)=>Pt.pts.some(p=>Ln.lines.some(l=>ptOnLine(p,l)&&!isEnd(p,l)));
 if(pl(A,B)||pl(B,A))return true;
 if(A.pts.some(p=>B.pts.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<=EPS)))return true;
 return false}
const pTouches=(A,B)=>pInter(A,B)&&!interiorsMeet(A,B);
function pCrosses(A,B){
 if(A.lines.length&&B.lines.length&&!A.polys.length&&!B.polys.length)return linesCross(A.lines,B.lines)&&!pWithin(A,B)&&!pWithin(B,A);
 if(A.lines.length&&!A.polys.length&&B.polys.length){const r=lineInPoly(A,B);return r.ins&&r.out}
 if(A.pts.length>1&&!A.lines.length&&!A.polys.length){let ins=false,out=false;for(const p of A.pts){if(inclB(p,B))ins=true;else out=true}return ins&&out}
 return false}
function pOverlaps(A,B){
 if(A.polys.length&&B.polys.length&&!A.lines.length&&!B.lines.length)return polyInterOverlap(A,B)&&!pWithin(A,B)&&!pWithin(B,A);
 if(!A.polys.length&&!B.polys.length&&A.lines.length&&B.lines.length)return linesCollinear(A.lines,B.lines)&&!pWithin(A,B)&&!pWithin(B,A);
 if(!A.polys.length&&!A.lines.length&&!B.polys.length&&!B.lines.length&&A.pts.length&&B.pts.length){
  const sh=A.pts.some(p=>B.pts.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<=EPS));return sh&&!pWithin(A,B)&&!pWithin(B,A)}
 return false}
const SL_FN={intersects:pInter,within:pWithin,contains:(A,B)=>pWithin(B,A),touches:pTouches,crosses:pCrosses,overlaps:pOverlaps,equals:(A,B)=>pWithin(A,B)&&pWithin(B,A)};

function gridIdx(items){
 let x0=1/0,y0=1/0,x1=-1/0,y1=-1/0;
 items.forEach(it=>{const b=it.box;if(b[0]<x0)x0=b[0];if(b[1]<y0)y0=b[1];if(b[2]>x1)x1=b[2];if(b[3]>y1)y1=b[3]});
 const n=Math.max(1,Math.min(200,Math.ceil(Math.sqrt(items.length)))),cw=(x1-x0)/n||1,ch=(y1-y0)/n||1,cells=new Map(),big=[];
 const rng=b=>[Math.max(0,Math.min(n-1,Math.floor((b[0]-x0)/cw))),Math.max(0,Math.min(n-1,Math.floor((b[2]-x0)/cw))),Math.max(0,Math.min(n-1,Math.floor((b[1]-y0)/ch))),Math.max(0,Math.min(n-1,Math.floor((b[3]-y0)/ch)))];
 items.forEach((it,i)=>{
  const r=rng(it.box);
  if((r[1]-r[0]+1)*(r[3]-r[2]+1)>400){big.push(i);return}
  for(let a=r[0];a<=r[1];a++)for(let b=r[2];b<=r[3];b++){const k=a*n+b;let c=cells.get(k);if(!c)cells.set(k,c=[]);c.push(i)}});
 let stamp=0;const seen=new Int32Array(items.length);
 return{query(b){
  if(b[2]<x0||b[0]>x1||b[3]<y0||b[1]>y1)return big.slice();
  const r=rng(b),out=big.slice();stamp++;for(const i of big)seen[i]=stamp;
  for(let a=r[0];a<=r[1];a++)for(let c=r[2];c<=r[3];c++){const l=cells.get(a*n+c);if(l)for(const i of l)if(seen[i]!==stamp){seen[i]=stamp;out.push(i)}}
  return out}}}
function geoBox(F,box){
 let a=box?box[0]:180,b=box?box[1]:90,c=box?box[2]:-180,d=box?box[3]:-90;
 const w=x=>{if(typeof x[0]==='number'){if(x[0]<a)a=x[0];if(x[0]>c)c=x[0];if(x[1]<b)b=x[1];if(x[1]>d)d=x[1]}else for(const y of x)w(y)};
 const g=o=>{if(!o)return;if(o.type==='GeometryCollection')o.geometries.forEach(g);else if(o.coordinates)w(o.coordinates)};
 F.forEach(f=>g(f&&f.geometry));return[a,b,c,d]}
/* matcher: for an A feature → list of B items satisfying predicate(A,B); items carry .f (B feature) */
function slMatcher(FA,FB,pred,dist){
 const preds=Array.isArray(pred)?pred:[pred],single=preds.length===1?preds[0]:null;
 const bb=geoBox(FB,geoBox(FA));
 const pr=gProj((bb[0]+bb[2])/2,(bb[1]+bb[3])/2);
 const items=[];
 FB.forEach(f=>{if(!f||!f.geometry)return;const P=gParts(f.geometry,pr),box=gBox(P);if(isFinite(box[0]))items.push({f,P,box})});
 const idx=items.length?gridIdx(items):{query:()=>[]};
 const pad=preds.includes('distance')?dist:EPS;
 return{items,
  match(fa){
   const PA=gParts(fa.geometry,pr),ba=gBox(PA);if(!isFinite(ba[0]))return[];
   const q=[ba[0]-pad,ba[1]-pad,ba[2]+pad,ba[3]+pad],out=[];
   for(const i of idx.query(q)){
    const it=items[i],b=it.box;
    if(b[0]>q[2]||b[2]<q[0]||b[1]>q[3]||b[3]<q[1])continue;
    let ok=false;
    for(const pr_ of preds){
     if(pr_==='distance')ok=gDist(PA,it.P,dist).d<=dist;
     else if(pr_==='disjoint')ok=pInter(PA,it.P);
     else ok=SL_FN[pr_](PA,it.P);
     if(ok)break}
    if(ok)out.push(it)}
   if(single==='disjoint'){const hit=new Set(out);return items.filter(it=>!hit.has(it))}
   return out}}}

/* ----- Spatial tool state and labels ----- */
const SL_K='geonegar-spatial-tools-v1';
const slDefaults=()=>({tool:'attr',attrA:null,locA:null,locB:null,locP:'intersects',locD:100,joinA:null,joinB:null,joinPs:['intersects'],joinD:100,pre:'b_',jout:'',jstats:[]});
const slDef=()=>{try{return Object.assign(slDefaults(),JSON.parse(localStorage.getItem(SL_K)||'{}'))}catch(e){return slDefaults()}};
const slSave=o=>{try{localStorage.setItem(SL_K,JSON.stringify(Object.assign(slDef(),o)))}catch(e){}};
const slq={tool:slDef().tool||'attr',run:0,pend:null,resL:null,sig:'',man:false};
const SL_PRED=[['intersects','برخورد / اشتراک دارد (Intersect)'],['contains','شامل می‌شود (Contain)'],['within','داخل است (Within)'],['touches','مماس است (Touch)'],['crosses','عبور می‌کند (Cross)'],['overlaps','هم‌پوشانی دارد (Overlap)'],['equals','برابر است (Equal)'],['disjoint','جدا است / برخورد ندارد (Disjoint)'],['distance','در فاصله‌ی مشخص است (Within distance)']];
const SL_OPS=[['=','=  مساوی'],['<>','<>  نامساوی'],['>','>  بزرگ‌تر'],['<','<  کوچک‌تر'],['>=','≥  بزرگ‌تر یا مساوی'],['<=','≤  کوچک‌تر یا مساوی'],['LIKE','LIKE  شامل متن'],['NOT LIKE','NOT LIKE  شامل نباشد'],['IN','IN  یکی از (با ویرگول)'],['NOT IN','NOT IN  هیچ‌کدام از'],['NULL','خالی است'],['NNULL','خالی نیست']];
const SL_HINT={
 attr:'یک یا چند شرط روی ستون‌های لایه بسازید (یا فرمول را مستقیم بنویسید). اگر شناسایی اجرا شده باشد، فقط عوارض داخل محدوده‌ی شناسایی (یا ردیف انتخاب‌شده) بررسی می‌شوند؛ این گزینه قابل خاموش‌کردن است.',
 loc:'عوارض لایه‌ی اول که با لایه‌ی دوم رابطه‌ی مکانی انتخاب‌شده را دارند پیدا می‌شوند. اگر شناسایی اجرا شده باشد، فقط عوارض داخل محدوده‌ی شناسایی (یا ردیف انتخاب‌شده) پردازش می‌شوند.',
 join:'دو لایه را انتخاب کنید و رابطه‌ی مکانی را مشخص کنید. هر عارضه‌ی لایه‌ی اول با تمام عوارض منطبق لایه‌ی دوم جفت می‌شود؛ ویژگی‌های هر دو لایه بدون خلاصه‌سازی به خروجی منتقل می‌شوند.'
};
const slMsg=(m,bad)=>{const el=$('slRes');el.innerHTML='';if(!m)return;const d=document.createElement('div');d.style.cssText='font-size:13px;margin:6px 0;color:'+(bad?'#a5281b':'inherit');d.textContent=m;el.appendChild(d)};
const slL=sel=>layers.find(l=>String(l.id)===sel.value);

/* layer lists (kept across refreshes; defaults remembered per tool) */
function slFill(force){
 const sig=layers.map(l=>l.id+':'+l.name+':'+l.geo.features.length).join('|');
 if(!force&&sig===slq.sig)return;slq.sig=sig;
 const d=slDef(),map_=[['saL','attrA'],['slA','locA'],['slB','locB'],['sjA','joinA'],['sjB','joinB']];
 map_.forEach(([id,k])=>{
  const el=$(id),cur=el.value,hadCur=!!cur;
  el.innerHTML=layers.length?layers.map(L_=>`<option value="${L_.id}">${esc(L_.name)} (${L_.geo.features.length})${L_.res?' — نتیجه':''}</option>`).join(''):'<option value="">— لایه‌ای بارگذاری نشده —</option>';
  const want=hadCur?cur:d[k],has=v=>v!=null&&[...el.options].some(o=>o.value===String(v));
  if(has(want))el.value=String(want);
  else if(k==='locB'||k==='joinB')el.selectedIndex=Math.min(1,el.options.length-1);
  else el.selectedIndex=0});
 slAttrFields();sjFields()}

/* fields of a layer */
const _fc=new WeakMap();
function lyFields(L_){
 const F=L_.geo.features,c=_fc.get(L_.geo);
 if(c&&c.n===F.length)return c;
 const names=[],seen=new Set(),st={},step=Math.max(1,Math.floor(F.length/5000));
 for(let i=0;i<F.length;i+=step){
  const p=F[i]&&F[i].properties||{};
  for(const k in p){
   if(!seen.has(k)){seen.add(k);names.push(k);st[k]={n:0,num:0}}
   const v=p[k];if(v==null||v===''||isImg(v))continue;st[k].n++;if(isNum(v))st[k].num++}}
 const num=new Set(names.filter(k=>st[k].n&&st[k].num/st[k].n>=.9));
 const r={n:F.length,names,num};_fc.set(L_.geo,r);return r}
function lyVals(L_,f){
 const F=L_.geo.features,m=new Map(),step=Math.max(1,Math.floor(F.length/8000));
 for(let i=0;i<F.length&&m.size<150;i+=step){const v=F[i]&&F[i].properties&&F[i].properties[f];if(v==null||v===''||isImg(v))continue;const k=String(v).slice(0,60);m.set(k,1)}
 return[...m.keys()].sort((a,b)=>a.localeCompare(b,'fa'))}

/* ---- Select By Attribute: condition builder ---- */
function saAddRow(pre){
 const L_=slL($('saL'));if(!L_)return toast('ابتدا یک لایه انتخاب کنید');
 const fl=lyFields(L_),r=document.createElement('div');r.className='sar lay';r.style.padding='6px';
 r.innerHTML=`<div class="row cr"><select class="c"><option value="AND">AND — هر دو شرط</option><option value="OR">OR — حداقل یکی</option></select></div>
 <div class="row"><select class="f">${fl.names.map(n=>`<option>${esc(n)}</option>`).join('')}</select><select class="o">${SL_OPS.map(o=>`<option value="${o[0]}">${o[1]}</option>`).join('')}</select></div>
 <div class="row"><input class="v" list="saDL" placeholder="مقدار" style="flex:1;min-width:90px"><button type="button" class="btn r x" style="padding:6px 12px">✕</button></div>`;
 if(pre){if(pre.f)r.querySelector('.f').value=pre.f;if(pre.o)r.querySelector('.o').value=pre.o}
 const upd=()=>{saConn();if(!slq.man)$('saExpr').value=saBuild()};
 r.querySelector('.f').onchange=()=>{saVals(r);upd()};
 r.querySelector('.o').onchange=()=>{const o=r.querySelector('.o').value;r.querySelector('.v').style.display=(o==='NULL'||o==='NNULL')?'none':'';upd()};
 r.querySelector('.v').oninput=upd;r.querySelector('.v').onfocus=()=>saVals(r);
 r.querySelector('.c').onchange=upd;
 r.querySelector('.x').onclick=()=>{r.remove();upd()};
 $('saRows').appendChild(r);saConn();upd()}
const saConn=()=>document.querySelectorAll('#saRows .sar').forEach((r,i)=>{r.querySelector('.cr').style.display=i?'':'none'});
function saVals(r){const L_=slL($('saL'));if(!L_)return;const f=r.querySelector('.f').value;$('saDL').innerHTML=f?lyVals(L_,f).map(v=>`<option value="${esc(v)}">`).join(''):''}
function saBuild(){
 const L_=slL($('saL'));if(!L_)return'';const fl=lyFields(L_);let out='';
 const qs=x=>"'"+String(x).replace(/'/g,"''")+"'";
 document.querySelectorAll('#saRows .sar').forEach(r=>{
  const f=r.querySelector('.f').value,op=r.querySelector('.o').value,v=r.querySelector('.v').value.trim();if(!f)return;
  const lit=x=>fl.num.has(f)&&isNum(x)?String(numOf(x)):qs(x);
  let t='"'+f.replace(/"/g,'""')+'"';
  if(op==='NULL')t+=' IS NULL';else if(op==='NNULL')t+=' IS NOT NULL';
  else if(op==='LIKE'||op==='NOT LIKE'){if(v==='')return;t+=' '+op+' '+qs(/[%_]/.test(v)?v:'%'+v+'%')}
  else if(op==='IN'||op==='NOT IN'){const it=v.split(/[,،]/).map(s=>s.trim()).filter(Boolean);if(!it.length)return;t+=' '+op+' ('+it.map(lit).join(', ')+')'}
  else{if(v==='')return;t+=' '+op+' '+lit(v)}
  out+=(out?' '+r.querySelector('.c').value+' ':'')+t});
 return out}
function slAttrFields(){
 const L_=slL($('saL'));
 /* rebuild the rows' column lists when the layer changes; keep rows that still make sense */
 document.querySelectorAll('#saRows .sar').forEach(r=>{
  const f=r.querySelector('.f'),cur=f.value,names=L_?lyFields(L_).names:[];
  f.innerHTML=names.map(n=>`<option>${esc(n)}</option>`).join('');if(names.includes(cur))f.value=cur});
 if(!slq.man&&$('saExpr'))$('saExpr').value=saBuild()}

/* ---- Join configuration has no aggregation controls ---- */
function sjFields(){}
(function(){
 $('slP').innerHTML=SL_PRED.map(p=>`<option value="${p[0]}">${p[1]}</option>`).join('');
 const d0=slDef();if(d0.locP)$('slP').value=d0.locP;
 if(Array.isArray(d0.joinPs)&&d0.joinPs.length)document.querySelectorAll('#sjPc input[data-p]').forEach(i=>i.checked=d0.joinPs.includes(i.dataset.p));
 if(d0.locD)$('slD').value=d0.locD;if(d0.joinD)$('sjD').value=d0.joinD;
 
})();
/* ---- tool switching ---- */
function slScopeUpd(apply){
 const cb=$('slScope'),inf=$('slScopeInfo');if(!cb||!inf)return;
 const ok=!!idm.didIdentify&&idm.items.length>0;cb.disabled=!ok;
 if(!ok){inf.textContent='شناسایی هنوز اجرا نشده است؛ کل لایه بررسی می‌شود';return}
 const by=new Set(idm.items.map(x=>x.L_.id)),it=idm.selectedItem;
 inf.textContent=it?'ردیف انتخاب‌شده: «'+fLabel(it.f)+'» از لایه‌ی «'+it.L_.name+'»':idm.items.length+' عارضه از '+by.size+' لایه در محدوده‌ی شناسایی';
 if(apply&&cb.checked){
  const L0=it?it.L_:(by.size===1?idm.items[0].L_:null);
  if(L0)['saL','slA','sjA'].forEach(id=>{const e=$(id);if(e&&[...e.options].some(o=>o.value===String(L0.id)))e.value=String(L0.id)})}}
function slToolSet(t){
 slq.tool=t;slq.pend=null;slSave({tool:t});
 document.querySelectorAll('#slTool button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));
 $('slAttr').hidden=t!=='attr';$('slLoc').hidden=t!=='loc';$('slJoin').hidden=t!=='join';
 $('slHint').textContent=SL_HINT[t];slDistVis();slMsg('');slScopeUpd(false)}
function slDistVis(){$('slDistRow').hidden=$('slP').value!=='distance';$('sjDistRow').hidden=!document.querySelector('#sjPc input[data-p="distance"]').checked}
function idTabSet(t){
 idm.tab=t;
 document.querySelectorAll('#idTab button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));
 $('idPaneId').hidden=t!=='id';$('idPaneSel').hidden=t!=='sel';
 if(t==='sel'){map.getContainer().style.cursor='';if(!$('saExpr').value.trim())slq.man=false;slFill(true);slToolSet(slq.tool);if(!$('saRows').children.length)saAddRow();slScopeUpd(true)}
 else if(idm.active)map.getContainer().style.cursor=idm.phase==='draw'?'crosshair':''}
$('idTab').onclick=e=>{const b=e.target.closest('button');if(b)idTabSet(b.dataset.t)};
$('slTool').onclick=e=>{const b=e.target.closest('button');if(b)slToolSet(b.dataset.t)};
$('saL').onchange=()=>{slSave({attrA:$('saL').value});slAttrFields()};
$('slA').onchange=()=>slSave({locA:$('slA').value});$('slB').onchange=()=>slSave({locB:$('slB').value});
$('sjA').onchange=()=>slSave({joinA:$('sjA').value});$('sjB').onchange=()=>slSave({joinB:$('sjB').value});
$('slP').onchange=()=>{slSave({locP:$('slP').value});slDistVis()};$('sjPc').onchange=()=>{slSave({joinPs:[...document.querySelectorAll('#sjPc input[data-p]:checked')].map(i=>i.dataset.p)});slDistVis()};
$('slD').onchange=()=>slSave({locD:$('slD').value});$('sjD').onchange=()=>slSave({joinD:$('sjD').value});
$('saAdd').onclick=()=>saAddRow();
$('saRebuild').onclick=()=>{slq.man=false;$('saExpr').value=saBuild()};
$('saExpr').oninput=()=>{slq.man=$('saExpr').value.trim()!==''};

$('slClr').onclick=()=>{slq.run++;slq.pend=null;slMsg('');slBusy(false)};

/* ---- results ---- */
/* run = compute only. The result waits in slq.pend until the person taps «افزودن خروجی به لایه‌ها» (no layer is made by running). */
function slPrepare(outs,note){
 slq.pend=null;
 const el=$('slRes');el.innerHTML='';
 const n=outs.length?outs[0].feats.length:0;
 if(!n){slMsg('هیچ عارضه‌ای با این شرط/رابطه انتخاب نشد؛ شرط، لایه‌ها یا رابطه‌ی مکانی را بررسی کنید.',true);return}
 slq.pend=outs;if(slq.scopeNote)note=(note||'')+slq.scopeNote;
 const h=document.createElement('div');h.style.cssText='font-size:14px;margin:8px 0 4px';
 h.innerHTML=`<b style="font-size:16px">${n}</b> عارضه ${note?esc(note):''}.`+(outs.length>1?`<br>${outs.length} لایه‌ی خروجی آماده است (یکی برای هر ستون): ${outs.map(o=>'«'+esc(o.tag)+'»').join('، ')}`:'')+`<div style="font-size:12px;color:var(--mt,#555);margin-top:4px">اجرا انجام شد؛ هنوز لایه‌ای ساخته نشده است. اول «جدول مشخصات (پیش‌نمایش)» را ببینید و بعد تصمیم بگیرید.</div>`;
 el.appendChild(h);
 const row=document.createElement('div');row.className='bgrid';
 const mk=(t,c,fn)=>{const b=document.createElement('button');b.type='button';b.className='btn '+c;b.textContent=t;b.onclick=fn;row.appendChild(b)};
 mk('📋 نمایش جدول','',slPreview);
 mk('➕ افزودن به لایه‌ها','',slCommit);
 mk('✖ رد کردن','g',()=>{slq.pend=null;slMsg('')});
 el.appendChild(row)}
/* preview the waiting result in the attribute-table page WITHOUT making a layer */
function slPreview(){
 const outs=slq.pend;if(!outs||!outs.length)return;
 const o=outs[0];
 atOpen({name:o.title+' — '+o.Lsrc.name+' ('+o.feats.length+' عارضه)',geo:{type:'FeatureCollection',features:o.feats},lyr:null,preview:true},'sId')}
function slCommit(){
 const outs=slq.pend;if(!outs||!outs.length)return;
 slq.pend=null;
 const Rs=outs.map(o=>{
  const R=mkResLayer(o.title+' — '+o.Lsrc.name+' ('+o.feats.length+') '+jalali(),o.feats);
  R.color=o.col;if(o.lab)R.lab=cleanLab(o.lab);
  rebuild(R);R.on=true;R.lyr.addTo(map);saveL(R);return R});
 renderList();slq.resL=Rs[Rs.length-1];
 const fit=()=>{try{map.fitBounds(Rs[0].lyr.getBounds(),{paddingTopLeft:[20,70],paddingBottomRight:[20,Math.min($('sId').offsetHeight+130,innerHeight*.6)],maxZoom:19})}catch(e){}};
 fit();
 const el=$('slRes');el.innerHTML='';
 const h=document.createElement('div');h.style.cssText='font-size:14px;margin:8px 0 4px';
 h.innerHTML=Rs.length===1?`لایه‌ی «<b>${esc(Rs[0].name)}</b>» (${Rs[0].geo.features.length} عارضه) در منوی «لایه‌ها» ساخته شد.`:`<b>${Rs.length}</b> لایه در منوی «لایه‌ها» ساخته شد:<br>${Rs.map(R=>'• '+esc(R.name)).join('<br>')}`;
 el.appendChild(h);
 const row=document.createElement('div');row.className='bgrid c2';
 const mk=(t,c,fn)=>{const b=document.createElement('button');b.type='button';b.className='btn '+c;b.textContent=t;b.onclick=fn;row.appendChild(b)};
 mk('🔍 زوم روی نتیجه','g',fit);
 mk('📋 جدول مشخصات','g',()=>atOpen(Rs[0]));
 mk('💾 خروجی / ذخیره','',()=>{svSel.clear();Rs.forEach(R=>{svSel.add(R.id);svSeen.add(R.id)});$('sSave').classList.remove('show');openSheet('sSave')});
 mk('📚 منوی لایه‌ها','g',()=>openSheet('sLayers'));
 el.appendChild(row)}
const slYield=()=>new Promise(z=>setTimeout(z));
function slBusy(on){$('slRun').disabled=on;$('slClr').style.display=on?'':'none'}

/* محدوده‌ی شناسایی: اگر شناسایی اجرا شده و گزینه‌ی محدودسازی روشن باشد، ورودی همان عوارض شناسایی‌شده‌ی لایه است
   (یا فقط عارضه‌ی انتخاب‌شده از فهرست). اگر عارضه‌ای از این لایه در محدوده نبود، کل لایه استفاده می‌شود و پیام می‌آید. */
function slScopedFeatures(L_){
 slq.scopeNote='';
 const cb=$('slScope');
 if(idm.didIdentify&&cb&&cb.checked){
  const it=idm.selectedItem;
  if(it&&it.L_&&it.L_.id===L_.id){slq.scopeNote=' (فقط عارضه‌ی انتخاب‌شده در شناسایی)';return [it.f]}
  const own=idm.items.filter(x=>x.L_&&x.L_.id===L_.id).map(x=>x.f);
  if(own.length){slq.scopeNote=' (فقط '+own.length+' عارضه‌ی داخل محدوده‌ی شناسایی)';return own}
  slq.scopeNote=' (در محدوده‌ی شناسایی عارضه‌ای از این لایه نبود؛ کل لایه بررسی شد)'}
 return L_.geo.features}
function slScopeCheck(L_){return false}
/* ---- run: Select By Attribute ---- */
async function saRun(){
 const L_=slL($('saL'));if(!L_)return toast('لایه‌ای انتخاب نشده است');
 if(slScopeCheck(L_))return;
 let src=$('saExpr').value.trim();
 if(!src){src=saBuild();slq.man=false;$('saExpr').value=src}   /* کادر فرمول خالی ولی شرط‌های بالا پر است → از خود شرط‌ها ساخته می‌شود */
 if(!src)return slMsg('شرط کامل نیست: در ردیف شرط، ستون و مقدار را وارد کنید (یا فرمول را مستقیم بنویسید).',true);
 let pred;try{pred=sqlCompile(src,lyFields(L_).names)}catch(e){return slMsg('خطا در فرمول: '+e.message,true)}
 const my=++slq.run,F=slScopedFeatures(L_),out=[];slBusy(true);slMsg('در حال انتخاب ...');
 let last=performance.now();
 try{
  for(let i=0;i<F.length;i++){
   const f=F[i];if(f&&f.geometry&&pred(f))out.push(f);
   if(performance.now()-last>40){if(slq.run!==my)return;slMsg('در حال انتخاب ... '+(i+1)+' از '+F.length);await slYield();last=performance.now()}}
 }catch(e){slBusy(false);return slMsg('خطا هنگام ارزیابی شرط: '+e.message,true)}
 slBusy(false);if(slq.run!==my)return;
 slPrepare([{title:'انتخاب با ویژگی',tag:'انتخاب با ویژگی',Lsrc:L_,feats:out.map(f=>copyFeat(f,{})),col:'#00acc1'}],'از '+F.length+' عارضه انتخاب شد')}

/* ---- run: Select By Location ---- */
function slDistVal(id){const v=parseFloat(dg($(id).value).replace(',','.'));return isFinite(v)&&v>=0?v:NaN}
async function slLocRun(){
 const LA=slL($('slA')),LB=slL($('slB'));if(!LA||!LB)return toast('هر دو لایه را انتخاب کنید');
 if(slScopeCheck(LA))return;
 const pred=$('slP').value,dist=pred==='distance'?slDistVal('slD'):0;
 if(pred==='distance'&&!(dist>=0))return slMsg('فاصله را (به متر) درست وارد کنید.',true);
 const my=++slq.run;slBusy(true);slMsg('در حال آماده‌سازی ...');await slYield();
 let M;try{M=slMatcher(LA.geo.features,LB.geo.features,pred,dist)}catch(e){slBusy(false);return slMsg('خطا: '+e.message,true)}
 if(!M.items.length&&pred!=='disjoint'){slBusy(false);return slMsg('لایه‌ی دوم عارضه‌ی دارای هندسه ندارد.',true)}
 const FA=slScopedFeatures(LA),out=[];let last=performance.now();
 try{
  for(let i=0;i<FA.length;i++){
   const f=FA[i];
   if(f&&f.geometry){const m=M.match(f);if(pred==='disjoint'?m.length===M.items.length:m.length>0)out.push(f)}
   if(performance.now()-last>40){if(slq.run!==my)return;slMsg('در حال بررسی ... '+(i+1)+' از '+FA.length);await slYield();last=performance.now()}}
 }catch(e){slBusy(false);return slMsg('خطا هنگام محاسبه: '+e.message,true)}
 slBusy(false);if(slq.run!==my)return;
 const pn=SL_PRED.find(p=>p[0]===pred)[1].replace(/\s*\(.*\)/,'');
 slPrepare([{title:'انتخاب با موقعیت',tag:'انتخاب با موقعیت',Lsrc:LA,feats:out.map(f=>copyFeat(f,{})),col:'#fb8c00'}],'«'+LA.name+'» '+pn+(pred==='distance'?' ('+fmtD(dist)+')':'')+' «'+LB.name+'»: '+out.length+' از '+FA.length)}

/* ---- run: Spatial Join (one output feature per matching pair; no summary) ---- */
async function sjRun(){
 const LA=slL($('sjA')),LB=slL($('sjB'));
 if(!LA||!LB)return toast('هر دو لایه را انتخاب کنید');
 if(LA.id===LB.id)return slMsg('برای اتصال مکانی، دو لایه‌ی متفاوت انتخاب کنید.',true);
 if(slScopeCheck(LA))return;
 const preds=[...document.querySelectorAll('#sjPc input[data-p]:checked')].map(i=>i.dataset.p);
 if(!preds.length)return slMsg('حداقل یک رابطه‌ی مکانی را انتخاب کنید.',true);
 const dist=preds.includes('distance')?slDistVal('sjD'):0;
 if(preds.includes('distance')&&!(dist>=0))return slMsg('فاصله را (به متر) درست وارد کنید.',true);
 const pre='b_',oname='اتصال مکانی';
 slSave({joinD:$('sjD').value,joinPs:preds});
 const my=++slq.run;slBusy(true);slMsg('در حال آماده‌سازی اتصال مکانی ...');await slYield();
 let M;try{M=slMatcher(LA.geo.features,LB.geo.features,preds,dist)}
 catch(e){slBusy(false);return slMsg('خطا در آماده‌سازی رابطه‌ی مکانی: '+e.message,true)}
 const FA=slScopedFeatures(LA),feats=[];let last=performance.now(),matched=0,pairs=0;
 const joinFields=lyFields(LB).names;
 try{
  for(let i=0;i<FA.length;i++){
   const f=FA[i];if(!f||!f.geometry)continue;
   const matches=M.match(f).map(it=>it.f).filter(x=>x&&x.geometry);
   if(matches.length){
    matched++;
    matches.forEach((g,j)=>{
     const props=Object.assign({},f.properties||{});
     joinFields.forEach(k=>{
      let outKey=pre+k;
      while(Object.prototype.hasOwnProperty.call(props,outKey))outKey='b_'+outKey;
      props[outKey]=g.properties&&Object.prototype.hasOwnProperty.call(g.properties,k)?g.properties[k]:null;
     });
     props['join_source_layer']=LA.name;
     props['join_target_layer']=LB.name;
     props['join_match_index']=j+1;
     props['join_match_total']=matches.length;
     feats.push({type:'Feature',properties:props,geometry:f.geometry});
    });
    pairs+=matches.length;
   }
   if(performance.now()-last>40){if(slq.run!==my)return;slMsg('در حال اتصال ... '+(i+1)+' از '+FA.length+' عارضه');await slYield();last=performance.now()}
  }
 }catch(e){slBusy(false);return slMsg('خطا هنگام اتصال: '+e.message,true)}
 slBusy(false);if(slq.run!==my)return;
 if(!feats.length)return slMsg('هیچ جفت عارضه‌ای با رابطه‌ی مکانی انتخاب‌شده پیدا نشد؛ خروجی ساخته نشد.',true);
 const outs=[{title:oname,tag:'اتصال با موقعیت',Lsrc:LA,feats,col:'#0b84c6'}];
 slPrepare(outs,`${pairs} جفت اتصال از ${matched} عارضه‌ی لایه‌ی اول؛ ویژگی‌های لایه‌ی دوم بدون خلاصه‌سازی اضافه شدند`);
}

$('slRun').onclick=()=>{
 if(!layers.length)return toast('ابتدا یک فایل مکانی بارگذاری کنید');
 slq.pend=null;
 ({attr:saRun,loc:slLocRun,join:sjRun})[slq.tool]()};
/* changing any input invalidates a waiting (not yet added) result */
['change','input'].forEach(ev=>$('idPaneSel').addEventListener(ev,e=>{if(e.target.closest&&e.target.closest('#slRes'))return;if(slq.pend){slq.pend=null;slMsg('')}}));

/* keep pickers in sync when layers change; keep cursor/clicks away from the identify drawing while this tab is open */
{const _rl=renderList;renderList=function(){const r=_rl.apply(this,arguments);if(idm.tab==='sel'&&idm.active)slFill();return r}}
{const _si=setId;setId=function(on){_si.apply(this,arguments);if(on&&idm.tab==='sel'){map.getContainer().style.cursor='';slFill(true)}}}
slq.tool=slDef().tool||'attr';
