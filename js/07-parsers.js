/* ---------- Parsers ---------- */
function xml(t){const d=new DOMParser().parseFromString(t,'text/xml');if(d.querySelector('parsererror'))throw new Error('ساختار XML نامعتبر است');return d}
const kids=(n,tag)=>[...n.getElementsByTagName(tag)];
function kmlCoords(s){return s.trim().split(/\s+/).map(c=>c.split(',').map(Number)).filter(c=>c.length>=2&&!isNaN(c[0])&&!isNaN(c[1])).map(c=>[c[0],c[1]])}
function kmlGeom(g){
 const nm=g.localName;
 if(nm==='Point'){const c=kmlCoords(g.getElementsByTagName('coordinates')[0].textContent);return c[0]?{type:'Point',coordinates:c[0]}:null}
 if(nm==='LineString'||nm==='LinearRing'){return{type:'LineString',coordinates:kmlCoords(g.getElementsByTagName('coordinates')[0].textContent)}}
 if(nm==='Polygon'){const rings=[];const ob=g.getElementsByTagName('outerBoundaryIs')[0];
  if(ob)rings.push(kmlCoords(ob.getElementsByTagName('coordinates')[0].textContent));
  kids(g,'innerBoundaryIs').forEach(i=>rings.push(kmlCoords(i.getElementsByTagName('coordinates')[0].textContent)));
  return rings.length?{type:'Polygon',coordinates:rings}:null}
 if(nm==='MultiGeometry'){const gs=[...g.children].map(kmlGeom).filter(Boolean);return mergeGeoms(gs)}
 return null}
function kml2geo(t){
 const d=xml(t),f=[],sty={};
 const sInfo=st=>{if(!st)return null;
  const c=['LineStyle','PolyStyle','IconStyle'].map(k=>st.getElementsByTagName(k)[0]).find(x=>x&&x.getElementsByTagName('color')[0]),ls=st.getElementsByTagName('LineStyle')[0],w=ls&&ls.getElementsByTagName('width')[0];
  return{c:c?kmlHex(c.getElementsByTagName('color')[0].textContent):null,w:w?parseFloat(w.textContent):null}};
 kids(d,'Style').forEach(st=>{const id=st.getAttribute('id');if(id)sty['#'+id]=sInfo(st)});
 kids(d,'StyleMap').forEach(m=>{const id=m.getAttribute('id'),pr=[...m.getElementsByTagName('Pair')].find(p=>{const k=p.getElementsByTagName('key')[0];return k&&k.textContent.trim()==='normal'}),u=pr&&pr.getElementsByTagName('styleUrl')[0];if(id&&u)sty['#'+id]=sty[u.textContent.trim()]||null});
 const ftype={};kids(d,'SimpleField').forEach(x=>{ftype[x.getAttribute('name')]=x.getAttribute('type')});
 const cols=new Set(),wds=new Set(),meta=[];
 kids(d,'Placemark').forEach(p=>{
  const props={};
  const nm=p.getElementsByTagName('name')[0],ds=p.getElementsByTagName('description')[0];
  if(nm)props['نام']=nm.textContent;
  if(ds)props['توضیحات']=ds.textContent;
  kids(p,'Data').forEach(x=>{const v=x.getElementsByTagName('value')[0];props[x.getAttribute('name')]=v?v.textContent:''});
  kids(p,'SimpleData').forEach(x=>{const k=x.getAttribute('name'),tx=x.textContent;props[k]=/^(int|uint|short|ushort|float|double)$/i.test(ftype[k]||'')&&tx.trim()!==''&&isFinite(+tx)?+tx:tx});
  kvAdd(props,nm?kvLines(nm.textContent):null);
  kvAdd(props,ds?(kvHtml(ds.textContent)||kvLines(ds.textContent)):null);
  const gs=[...p.children].map(kmlGeom).filter(Boolean);
  if(!gs.length)return;
  const own=[...p.children].find(c=>c.localName==='Style'),su=[...p.children].find(c=>c.localName==='styleUrl'),si=own?sInfo(own):(su?sty[su.textContent.trim()]:null);
  if(si){if(si.c)cols.add(si.c);if(si.w)wds.add(si.w)}
  meta.push(si);
  f.push({type:'Feature',properties:props,geometry:mergeGeoms(gs)})});
 if(cols.size>1)f.forEach((x,i)=>{const m=meta[i];if(m&&m.c)x.properties['رنگ KML']=m.c});
 if(wds.size>1)f.forEach((x,i)=>{const m=meta[i];if(m&&m.w)x.properties['ضخامت KML']=m.w});
 return{type:'FeatureCollection',features:f}}
function gpx2geo(t){
 const d=xml(t),f=[],pt=n=>[+n.getAttribute('lon'),+n.getAttribute('lat')];
 const pr=n=>{const o={};['name','desc','cmt','type'].forEach(k=>{const e=n.getElementsByTagName(k)[0];if(e)o[k==='name'?'نام':k==='desc'?'توضیحات':k]=e.textContent});const el=n.getElementsByTagName('ele')[0];if(el)o['ارتفاع']=el.textContent;return o};
 kids(d,'wpt').forEach(w=>f.push({type:'Feature',properties:pr(w),geometry:{type:'Point',coordinates:pt(w)}}));
 kids(d,'trk').forEach(t=>{const segs=kids(t,'trkseg').map(s=>kids(s,'trkpt').map(pt)).filter(s=>s.length>1);
  if(segs.length)f.push({type:'Feature',properties:pr(t),geometry:segs.length===1?{type:'LineString',coordinates:segs[0]}:{type:'MultiLineString',coordinates:segs}})});
 kids(d,'rte').forEach(r=>{const c=kids(r,'rtept').map(pt);if(c.length>1)f.push({type:'Feature',properties:pr(r),geometry:{type:'LineString',coordinates:c}})});
 return{type:'FeatureCollection',features:f}}
function normGeo(g){
 if(g.type==='FeatureCollection')return g;
 if(g.type==='Feature')return{type:'FeatureCollection',features:[g]};
 if(g.type&&g.coordinates||g.type==='GeometryCollection')return{type:'FeatureCollection',features:[{type:'Feature',properties:{},geometry:g}]};
 throw new Error('GeoJSON نامعتبر است')}
function checkCoords(g){
 let bad=0,n=0;turf.coordEach(g,c=>{n++;if(!(Math.abs(c[0])<=180&&Math.abs(c[1])<=90))bad++});
 if(!n)throw new Error('هیچ عارضه‌ای در فایل پیدا نشد');
 if(bad)throw new Error('مختصات خارج از محدوده WGS84 است؛ احتمالاً فایل در UTM/سیستم دیگری است یا طول و عرض جابه‌جاست')}
