/* ---------- Geometry core (planar local projection, meters; no external library) ---------- */
const D2R=Math.PI/180,ERAD=6371008.8;
function gProj(lon0,lat0){const kx=ERAD*D2R*Math.cos(lat0*D2R),ky=ERAD*D2R;return{f:c=>[(c[0]-lon0)*kx,(c[1]-lat0)*ky],b:p=>[lon0+p[0]/kx,lat0+p[1]/ky]}}
function gParts(g,pr,o){
 o=o||{pts:[],lines:[],polys:[]};if(!g)return o;
 const t=g.type,c=g.coordinates,P=pr.f;
 if(t==='Point')o.pts.push(P(c));
 else if(t==='MultiPoint')c.forEach(x=>o.pts.push(P(x)));
 else if(t==='LineString')o.lines.push(c.map(P));
 else if(t==='MultiLineString')c.forEach(l=>o.lines.push(l.map(P)));
 else if(t==='Polygon')o.polys.push(c.map(r=>r.map(P)));
 else if(t==='MultiPolygon')c.forEach(pl=>o.polys.push(pl.map(r=>r.map(P))));
 else if(t==='GeometryCollection')g.geometries.forEach(x=>gParts(x,pr,o));
 return o}
const gLines=P=>{const a=P.lines.slice();P.polys.forEach(pl=>pl.forEach(r=>a.push(r)));return a};
function bx(pts){let a=1/0,b=1/0,c=-1/0,d=-1/0;for(const p of pts){if(p[0]<a)a=p[0];if(p[0]>c)c=p[0];if(p[1]<b)b=p[1];if(p[1]>d)d=p[1]}return[a,b,c,d]}
function gBox(P){return bx(P.pts.concat(...gLines(P)))}
function segPt(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],L2=dx*dx+dy*dy;let t=L2?((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L2:0;t=t<0?0:t>1?1:t;
 const q=[a[0]+t*dx,a[1]+t*dy];return{q,d2:(p[0]-q[0])*(p[0]-q[0])+(p[1]-q[1])*(p[1]-q[1])}}
function segsX(a,b,c,d){
 const o=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
 const d1=o(c,d,a),d2=o(c,d,b),d3=o(a,b,c),d4=o(a,b,d);
 if(((d1>0&&d2<0)||(d1<0&&d2>0))&&((d3>0&&d4<0)||(d3<0&&d4>0)))return true;
 const on=(p,q,r)=>Math.min(p[0],q[0])<=r[0]&&r[0]<=Math.max(p[0],q[0])&&Math.min(p[1],q[1])<=r[1]&&r[1]<=Math.max(p[1],q[1]);
 return(d1===0&&on(c,d,a))||(d2===0&&on(c,d,b))||(d3===0&&on(a,b,c))||(d4===0&&on(a,b,d))}
function inRing(p,r){let s=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])s=!s}return s}
function inPoly(p,rings){if(!rings.length||!inRing(p,rings[0]))return false;for(let i=1;i<rings.length;i++)if(inRing(p,rings[i]))return false;return true}
const boxD2=(p,b)=>{const dx=Math.max(b[0]-p[0],0,p[0]-b[2]),dy=Math.max(b[1]-p[1],0,p[1]-b[3]);return dx*dx+dy*dy};
/* exact minimum distance between two projected geometries; d=0 on intersection/containment.
   maxD: early rejection when bounding boxes are farther apart than maxD. Returns {d,a,b} (a on A, b on B) */
function gDist(A,B,maxD){
 const ba=gBox(A),bb=gBox(B);
 if(!isFinite(ba[0])||!isFinite(bb[0]))return{d:Infinity};
 const gx=Math.max(0,ba[0]-bb[2],bb[0]-ba[2]),gy=Math.max(0,ba[1]-bb[3],bb[1]-ba[3]);
 if(maxD!=null&&Math.hypot(gx,gy)>maxD)return{d:Infinity};
 const first=P=>{const a=P.pts.slice();P.lines.forEach(l=>l.length&&a.push(l[0]));P.polys.forEach(pl=>pl[0]&&pl[0].length&&a.push(pl[0][0]));return a};
 for(const p of first(A))for(const pl of B.polys)if(inPoly(p,pl))return{d:0,a:p,b:p};
 for(const p of first(B))for(const pl of A.polys)if(inPoly(p,pl))return{d:0,a:p,b:p};
 const la=gLines(A),lb=gLines(B),lbb=lb.map(bx);
 for(const l of la)for(let i=1;i<l.length;i++){const a1=l[i-1],a2=l[i],x0=Math.min(a1[0],a2[0]),x1=Math.max(a1[0],a2[0]),y0=Math.min(a1[1],a2[1]),y1=Math.max(a1[1],a2[1]);
  for(let k=0;k<lb.length;k++){const q=lbb[k];if(q[0]>x1||q[2]<x0||q[1]>y1||q[3]<y0)continue;const m=lb[k];
   for(let j=1;j<m.length;j++)if(segsX(a1,a2,m[j-1],m[j]))return{d:0,a:a1,b:a1}}}
 let best={d2:Infinity};
 const scan=(V,Q,swap)=>{
  const qb=Q.l.map(bx);
  for(const v of V){
   for(const p of Q.pts){const d2=(v[0]-p[0])*(v[0]-p[0])+(v[1]-p[1])*(v[1]-p[1]);if(d2<best.d2)best=swap?{d2,a:p,b:v}:{d2,a:v,b:p}}
   for(let k=0;k<Q.l.length;k++){if(boxD2(v,qb[k])>=best.d2)continue;const m=Q.l[k];
    if(m.length===1){const p=m[0],d2=(v[0]-p[0])*(v[0]-p[0])+(v[1]-p[1])*(v[1]-p[1]);if(d2<best.d2)best=swap?{d2,a:p,b:v}:{d2,a:v,b:p}}
    for(let j=1;j<m.length;j++){const s=segPt(v,m[j-1],m[j]);if(s.d2<best.d2)best=swap?{d2:s.d2,a:s.q,b:v}:{d2:s.d2,a:v,b:s.q}}}}};
 scan(A.pts.concat(...la),{pts:B.pts,l:lb},false);
 scan(B.pts.concat(...lb),{pts:A.pts,l:la},true);
 return best.d2===Infinity?{d:Infinity}:{d:Math.sqrt(best.d2),a:best.a,b:best.b}}
const gCenter=g=>{let a=180,b=90,c=-180,d=-90;const w=x=>{if(typeof x[0]==='number'){if(x[0]<a)a=x[0];if(x[0]>c)c=x[0];if(x[1]<b)b=x[1];if(x[1]>d)d=x[1]}else x.forEach(w)};
 if(g.type==='GeometryCollection')g.geometries.forEach(x=>w(x.coordinates));else w(g.coordinates);return[(a+c)/2,(b+d)/2]};
const COMPASS=['شمال','شمال‌شرق','شرق','جنوب‌شرق','جنوب','جنوب‌غرب','غرب','شمال‌غرب'];
function compassFa(a,b){const dx=b[0]-a[0],dy=b[1]-a[1];if(Math.hypot(dx,dy)<.01)return'';let az=Math.atan2(dx,dy)/D2R;if(az<0)az+=360;return COMPASS[Math.round(az/45)%8]}
function circlePoly(lon,lat,r,n){n=n||72;const d=r/ERAD,la=lat*D2R,lo=lon*D2R,ring=[];
 for(let i=n;i>=0;i--){const br=2*Math.PI*i/n,la2=Math.asin(Math.sin(la)*Math.cos(d)+Math.cos(la)*Math.sin(d)*Math.cos(br)),
  lo2=lo+Math.atan2(Math.sin(br)*Math.sin(d)*Math.cos(la),Math.cos(d)-Math.sin(la)*Math.sin(la2));ring.push([+(lo2/D2R).toFixed(7),+(la2/D2R).toFixed(7)])}
 return{type:'Polygon',coordinates:[ring]}}
/* distance (m) from a GPS fix to a feature geometry */
function userDist(fx,g){if(!g)return null;const pr=gProj(fx.lon,fx.lat),r=gDist({pts:[[0,0]],lines:[],polys:[]},gParts(g,pr));return isFinite(r.d)?r.d:null}
