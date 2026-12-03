/* ---------- Labels (text from a column or a Python-style calculated expression) drawn on a canvas layer ---------- */
const LAB_FONTS=[['Tahoma','Tahoma'],['Vazirmatn','وزیرمتن (در صورت نصب بودن)'],['Segoe UI','Segoe UI'],['Arial','Arial'],['Verdana','Verdana'],['Georgia','Georgia'],['Times New Roman','Times New Roman'],['Courier New','Courier New'],['Noto Naskh Arabic','Noto Naskh Arabic'],['sans-serif','پیش‌فرض دستگاه'],['serif','Serif'],['monospace','Monospace']];
const LAB_TXT=['#111111','#ffffff','#c0392b','#d35400','#f1c40f','#27ae60','#16a085','#2980b9','#8e44ad','#e91e63','#795548','#7f8c8d'];
const LAB_HALO=['none','#ffffff','#000000','#ffeb3b','#e0e0e0'];
const LAB_EX=[['ادغام نام و سایز','!NAME! + " - " + str(!SIZE!)'],['f-string','f"{!NAME!} ({!SIZE!} mm)"'],['قالب %','"%s / %d" % (!NAME!, !SIZE!)'],['حروف بزرگ + برش','!NAME!.upper()[0:3]'],['استخراج از متن','!نام!.split("size :")[1].strip()'],['شرطی','"بزرگ" if !SIZE! >= 200 else "کوچک"'],['طول خط (متر)','str(round(!shape.length!, 1)) + " m"']];
const labDef=()=>({on:true,src:'col',field:'',expr:'',font:'Tahoma',size:13,bold:false,color:'#111111',halo:'#ffffff',minZoom:15});
function cleanLab(x){
 if(!x||typeof x!=='object')return null;
 const d=labDef(),hex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v),fo=LAB_FONTS.some(f=>f[0]===x.font);
 return{on:!!x.on,src:x.src==='expr'?'expr':'col',field:typeof x.field==='string'?x.field.slice(0,200):'',expr:typeof x.expr==='string'?x.expr.slice(0,1500):'',
  font:fo?x.font:d.font,size:Math.max(6,Math.min(48,+x.size||d.size)),bold:!!x.bold,
  color:x.color==='auto'||hex(x.color)?x.color:d.color,halo:x.halo==='none'||hex(x.halo)?x.halo:d.halo,minZoom:Math.max(0,Math.min(22,isFinite(+x.minZoom)?+x.minZoom:d.minZoom))}}
/* anchor point of a feature's label: point itself, middle of a line, centroid of a polygon */
function geomAnchor(g){
 if(!g)return null;
 const t=g.type,c=g.coordinates;
 if(t==='Point')return c;
 if(t==='MultiPoint')return c[0]||null;
 const lineMid=l=>{if(l.length<2)return l[0]||null;let tot=0;const d=[];for(let i=1;i<l.length;i++){const s=Math.hypot(l[i][0]-l[i-1][0],l[i][1]-l[i-1][1]);d.push(s);tot+=s}let h=tot/2;for(let i=0;i<d.length;i++){if(h<=d[i]||i===d.length-1){const f=d[i]?h/d[i]:0;return[l[i][0]+(l[i+1][0]-l[i][0])*f,l[i][1]+(l[i+1][1]-l[i][1])*f]}h-=d[i]}return l[0]};
 const len=l=>{let s=0;for(let i=1;i<l.length;i++)s+=Math.hypot(l[i][0]-l[i-1][0],l[i][1]-l[i-1][1]);return s};
 const ringC=r=>{let a=0,x=0,y=0;for(let i=0;i<r.length-1;i++){const k=r[i][0]*r[i+1][1]-r[i+1][0]*r[i][1];a+=k;x+=(r[i][0]+r[i+1][0])*k;y+=(r[i][1]+r[i+1][1])*k}
  if(Math.abs(a)<1e-18){const xs=r.map(p=>p[0]),ys=r.map(p=>p[1]);return[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2,0]}return[x/(3*a),y/(3*a),Math.abs(a/2)]};
 if(t==='LineString')return lineMid(c);
 if(t==='MultiLineString'){let b=null,bl=-1;c.forEach(l=>{const L=len(l);if(L>bl){bl=L;b=l}});return b?lineMid(b):null}
 if(t==='Polygon')return c[0]&&c[0].length>2?ringC(c[0]).slice(0,2):null;
 if(t==='MultiPolygon'){let b=null,ba=-1;c.forEach(p=>{if(p[0]&&p[0].length>2){const r=ringC(p[0]);if(r[2]>ba){ba=r[2];b=r}}});return b?b.slice(0,2):null}
 if(t==='GeometryCollection')for(const x of g.geometries){const a=geomAnchor(x);if(a)return a}
 return null}
/* geometry-derived pseudo fields: !shape.length! !shape.area! $length $area $x $y $id ... (meters / square meters, local planar projection) */
function shapeField(f,k,idx){
 const g=f.geometry;if(!g)throw new Error('عارضه هندسه ندارد');
 if(k==='$id')return idx+1;
 const a=geomAnchor(g),pr=gProj(a[0],a[1]),P=gParts(g,pr);
 const ringA=r=>{let s=0;for(let i=0;i<r.length-1;i++)s+=r[i][0]*r[i+1][1]-r[i+1][0]*r[i][1];return s/2};
 if(k==='shape.length'||k==='$length'){let L=0;gLines(P).forEach(l=>{for(let i=1;i<l.length;i++)L+=Math.hypot(l[i][0]-l[i-1][0],l[i][1]-l[i-1][1])});return L}
 if(k==='shape.area'||k==='$area'){let A=0;P.polys.forEach(pl=>{pl.forEach((r,i)=>{A+=(i?-1:1)*Math.abs(ringA(r))})});return A}
 if(k==='shape.centroid.x'||k==='shape.x'||k==='$x')return a[0];
 if(k==='shape.centroid.y'||k==='shape.y'||k==='$y')return a[1];
 const first=()=>{let c=g.coordinates;while(Array.isArray(c[0]))c=c[0];return c},last=()=>{let c=g.coordinates;while(Array.isArray(c[0]))c=c[c.length-1];return c};
 if(k==='shape.firstpoint.x')return first()[0];if(k==='shape.firstpoint.y')return first()[1];
 if(k==='shape.lastpoint.x')return last()[0];if(k==='shape.lastpoint.y')return last()[1];
 if(k==='shape.type')return /Point/.test(g.type)?'POINT':/Line/.test(g.type)?'POLYLINE':'POLYGON';
 throw new Error('ستون «'+k+'» پیدا نشد')}
function labField(f,idx){
 const p=f.properties||{};let low=null;
 return name=>{
  if(Object.prototype.hasOwnProperty.call(p,name))return p[name];
  const k=String(name).toLowerCase();
  if(k.startsWith('shape.')||k[0]==='$')return shapeField(f,k,idx);
  if(!low){low={};for(const x in p)low[x.toLowerCase()]=x}
  if(Object.prototype.hasOwnProperty.call(low,k))return p[low[k]];
  if(k==='oid'||k==='fid'||k==='objectid')return idx+1;
  throw new Error('ستون «'+name+'» پیدا نشد')}}
function labPreview(L_,src){
 let c;try{c=pyCompile(src)}catch(e){return{err:e.message}}
 const fs=L_.geo.features,lines=[];let errs=0,first='';
 for(let i=0;i<Math.min(fs.length,400);i++){
  try{const v=c.run({field:labField(fs[i],i)});if(lines.length<3)lines.push(pyStr(v))}catch(e){errs++;if(!first)first=e.message}}
 return{lines,errs,first,fields:c.fields}}
/* collision-free placement: items=[{x,y,w,h}] in screen px (already filtered to the view); greedy grid test */
function labPlace(items,maxN,cell){
 cell=cell||48;const grid=new Map(),out=[];
 for(const it of items){
  if(out.length>=maxN)break;
  const x0=Math.floor((it.x-it.w/2)/cell),x1=Math.floor((it.x+it.w/2)/cell),y0=Math.floor((it.y-it.h/2)/cell),y1=Math.floor((it.y+it.h/2)/cell);
  let hit=false;
  for(let gx=x0;gx<=x1&&!hit;gx++)for(let gy=y0;gy<=y1&&!hit;gy++){
   const l=grid.get(gx+','+gy);if(l)for(const r of l){if(!(it.x+it.w/2<r.x-r.w/2||it.x-it.w/2>r.x+r.w/2||it.y+it.h/2<r.y-r.h/2||it.y-it.h/2>r.y+r.h/2)){hit=true;break}}}
  if(hit)continue;
  for(let gx=x0;gx<=x1;gx++)for(let gy=y0;gy<=y1;gy++){const k=gx+','+gy;(grid.get(k)||grid.set(k,[]).get(k)).push(it)}
  out.push(it)}
 return out}
const LabelLayer=L.Layer.extend({
 initialize(L_){this.L_=L_;this._items=null},
 onAdd(map){
  if(!map.getPane('labelPane')){const p=map.createPane('labelPane');p.style.zIndex=450;p.style.pointerEvents='none'}
  const c=this._c=L.DomUtil.create('canvas','wg-labels');c.style.pointerEvents='none';c.style.position='absolute';
  map.getPane('labelPane').appendChild(c);
  map.on('moveend zoomend resize',this._draw,this);map.on('zoomstart',this._hide,this);this._draw()},
 onRemove(map){map.off('moveend zoomend resize',this._draw,this);map.off('zoomstart',this._hide,this);L.DomUtil.remove(this._c);this._c=null},
 invalidate(){this._items=null;this._draw()},
 _hide(){if(this._c)this._c.style.visibility='hidden'},
 _build(){
  const L_=this.L_,lab=L_.lab,items=[];let c=null;
  if(lab.src==='expr'){try{c=pyCompile(lab.expr)}catch(e){this._err=e.message;return items}}
  L_.geo.features.forEach((f,i)=>{
   let t='';
   try{t=c?pyStr(c.run({field:labField(f,i)})):pyStr(f.properties&&f.properties[lab.field])}catch(e){t=''}
   t=t.replace(/\s*[\r\n]+\s*/g,' · ');if(!t)return;const a=geomAnchor(f.geometry);if(!a||!isFinite(a[0])||!isFinite(a[1]))return;
   items.push({lat:a[1],lng:a[0],t:t.length>80?t.slice(0,80):t,f,pt:!!f.geometry&&/Point/.test(f.geometry.type)})});
  return items},
 _draw(){
  const m=this._map,L_=this.L_,lab=L_&&L_.lab,c=this._c;if(!m||!c||!lab)return;
  const sz=m.getSize(),dpr=window.devicePixelRatio||1;
  c.width=Math.round(sz.x*dpr);c.height=Math.round(sz.y*dpr);c.style.width=sz.x+'px';c.style.height=sz.y+'px';
  L.DomUtil.setPosition(c,m.containerPointToLayerPoint([0,0]));c.style.visibility='visible';
  const ctx=c.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,sz.x,sz.y);
  if(!lab.on||m.getZoom()<lab.minZoom)return;
  if(!this._items)this._items=this._build();
  const b=m.getBounds().pad(0.05),fs=lab.size,font=(lab.bold?'bold ':'')+fs+'px "'+lab.font+'",sans-serif';
  ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
  const dy=fs/2+(L_.icon==='circle'?10:(ICONS[L_.icon]&&ICONS[L_.icon][2]?6:16)),vis=[];
  for(const it of this._items){
   if(!b.contains([it.lat,it.lng]))continue;
   if(symHidden(L_,it.f))continue;
   const p=m.latLngToContainerPoint([it.lat,it.lng]);
   vis.push({x:p.x,y:p.y+(it.pt?dy:0),w:ctx.measureText(it.t).width+6,h:fs+4,it})}
  const placed=labPlace(vis,1200);
  for(const v of placed){
   const it=v.it;
   ctx.save();ctx.translate(v.x,v.y);
   if(lab.halo!=='none'){ctx.lineWidth=Math.max(3,fs/4);ctx.strokeStyle=lab.halo;ctx.strokeText(it.t,0,0)}
   ctx.fillStyle=lab.color==='auto'?(symColor(L_,it.f)||L_.color):lab.color;ctx.fillText(it.t,0,0);ctx.restore()}}
});
function labApply(L_){
 const on=!!(L_.lab&&L_.lab.on);
 if(!on){if(L_.labL&&map.hasLayer(L_.labL))map.removeLayer(L_.labL);saveL(L_);return}
 if(!L_.labL)L_.labL=new LabelLayer(L_);
 if(map.hasLayer(L_.lyr)&&!map.hasLayer(L_.labL))L_.labL.addTo(map);else L_.labL.invalidate();
 saveL(L_)}
async function labCalcCreate(L_,name,src,after){
 name=String(name||'').trim();
 if(!name)return toast('نام ستون جدید را بنویسید');
 if(name.length>60||UKEYS.includes(name))return toast('نام ستون نامعتبر یا رزروشده است');
 let c;try{c=pyCompile(src)}catch(e){return toast('خطای عبارت: '+e.message,6000)}
 const fs=L_.geo.features,exists=fs.some(f=>f.properties&&Object.prototype.hasOwnProperty.call(f.properties,name));
 if(!await dlg((exists?'ستون «'+name+'» وجود دارد و مقدارهای آن بازنویسی می‌شود.\n':'')+'ستون «'+name+'» برای '+fs.length+' عارضه ساخته شود؟'))return;
 let errs=0,first='';
 fs.forEach((f,i)=>{f.properties=f.properties||{};let v=null;
  try{v=c.run({field:labField(f,i)});if(typeof v==='boolean'||v===undefined)v=v===undefined?null:v;else if(Array.isArray(v))v=pyStr(v)}catch(e){errs++;if(!first)first=e.message;v=null}
  f.properties[name]=v});
 saveL(L_);if(L_.labL)L_.labL.invalidate();
 toast('ستون «'+name+'» ساخته شد'+(errs?` | ${errs} عارضه خطا داشت (${first})`:''),6000);
 if(after)after()}
function labPanel(L_,box){
 box.innerHTML='';
 const fields=symFields(L_),lab=L_.lab||(L_.lab=Object.assign(labDef(),{on:false,field:fields[0]||''}));
 const ap=()=>labApply(L_);
 const row=(...ch)=>{const r=document.createElement('div');r.className='row';r.style.alignItems='center';ch.forEach(x=>x&&r.appendChild(x));return r};
 const lbl=(t,el)=>{const l=document.createElement('label');l.style.fontSize='13px';l.append(t+' ',el);return l};
 const mkSel=(opts,val,fn)=>{const s=document.createElement('select');opts.forEach(([v,t])=>{const o=document.createElement('option');o.value=v;o.textContent=t;if(v===val)o.selected=true;s.appendChild(o)});s.onchange=()=>fn(s.value);return s};
 // on/off
 const cb=document.createElement('input');cb.type='checkbox';cb.checked=!!lab.on;
 cb.onchange=()=>{lab.on=cb.checked;if(lab.on&&lab.src==='col'&&!lab.field)lab.field=fields[0]||'';ap();setT()};
 const t0=document.createElement('label');t0.style.fontWeight='700';t0.append(cb,' نمایش لیبل روی نقشه');
 box.appendChild(row(t0));
 // source
 const srcOpts=fields.map(f=>[f,f]).concat([['__expr__','✎ عبارت محاسباتی (Python)']]);
 const srcSel=mkSel(srcOpts,lab.src==='expr'?'__expr__':(lab.field||fields[0]||''),v=>{if(v==='__expr__')lab.src='expr';else{lab.src='col';lab.field=v}ap();ex.hidden=lab.src!=='expr'});
 box.appendChild(row(lbl('متن لیبل از:',srcSel)));
 {const kr=kvRow(L_,()=>labPanel(L_,box));if(kr)box.appendChild(kr)}
 // expression editor
 const ex=document.createElement('div');ex.hidden=lab.src!=='expr';
 const chips=document.createElement('div');chips.style.cssText='display:flex;flex-wrap:wrap;gap:4px;margin:4px 0';
 const ta=document.createElement('textarea');ta.rows=3;ta.dir='ltr';ta.spellcheck=false;ta.value=lab.expr;ta.placeholder='!NAME! + " - " + str(!SIZE!)';ta.style.cssText='width:100%;box-sizing:border-box;font-family:monospace;font-size:13px';
 fields.slice(0,60).forEach(f=>{const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=f;b.onclick=()=>{const s=ta.selectionStart??ta.value.length,e=ta.selectionEnd??s,ins='!'+f+'!';ta.value=ta.value.slice(0,s)+ins+ta.value.slice(e);ta.focus();ta.selectionStart=ta.selectionEnd=s+ins.length;pv()};chips.appendChild(b)});
 const exb=document.createElement('div');exb.style.cssText='display:flex;flex-wrap:wrap;gap:4px;margin:4px 0';
 LAB_EX.forEach(([t,s])=>{const b=document.createElement('button');b.type='button';b.className='chip ex';b.textContent=t;b.onclick=()=>{ta.value=s;pv()};exb.appendChild(b)});
 const pvEl=document.createElement('div');pvEl.style.cssText='font-size:12px;margin:4px 0;color:var(--mt);word-break:break-word';
 let pvT=0;function pv(){clearTimeout(pvT);pvT=setTimeout(()=>{const s=ta.value.trim();if(!s){pvEl.textContent='';return}const r=labPreview(L_,s);
  pvEl.textContent=r.err?'❌ '+r.err:'پیش‌نمایش: '+(r.lines.length?r.lines.map(x=>'«'+x+'»').join('  ،  '):'—')+(r.errs?`  |  ${r.errs} خطا (${r.first})`:'');
  pvEl.style.color=r.err||r.errs?'#c0392b':'var(--mt)'},250)}
 ta.oninput=pv;
 const apb=document.createElement('button');apb.type='button';apb.className='btn g';apb.style.fontSize='12px';apb.textContent='اعمال برای لیبل';
 apb.onclick=()=>{try{pyCompile(ta.value)}catch(e){return toast('خطای عبارت: '+e.message,6000)}lab.src='expr';lab.expr=ta.value.trim();lab.on=true;cb.checked=true;ap()};
 const nm=document.createElement('input');nm.type='text';nm.placeholder='نام ستون جدید';nm.style.cssText='flex:1;min-width:90px';
 const crb=document.createElement('button');crb.type='button';crb.className='btn';crb.style.fontSize='12px';crb.textContent='ایجاد ستون دائمی';
 crb.onclick=()=>labCalcCreate(L_,nm.value,ta.value,()=>{labPanel(L_,box)});
 const hint=document.createElement('div');hint.style.cssText='font-size:11px;color:var(--mt)';
 hint.textContent='ستون را با !نام_ستون! بنویسید؛ مثل ArcGIS. «اعمال برای لیبل» فقط متن لیبل را می‌سازد و داده را تغییر نمی‌دهد؛ «ایجاد ستون دائمی» ستونی با همین مقدارها به جدول مشخصات همه‌ی عارضه‌ها اضافه می‌کند.';
 ex.append(chips,ta,exb,pvEl,row(apb),row(nm,crb),hint);box.appendChild(ex);pv();
 // style
 const fontSel=mkSel(LAB_FONTS,lab.font,v=>{lab.font=v;ap()});
 const size=document.createElement('input');size.type='number';size.min=6;size.max=48;size.value=lab.size;size.style.width='64px';size.onchange=()=>{lab.size=Math.max(6,Math.min(48,+size.value||13));size.value=lab.size;ap()};
 const bold=document.createElement('input');bold.type='checkbox';bold.checked=lab.bold;bold.onchange=()=>{lab.bold=bold.checked;ap()};
 box.appendChild(row(lbl('فونت:',fontSel)));
 box.appendChild(row(lbl('اندازه:',size),lbl('ضخیم',bold)));
 const pal=(title,colors,cur,set,extra)=>{
  const w=document.createElement('div');w.style.cssText='margin:6px 0';const h=document.createElement('div');h.style.cssText='font-size:13px;margin-bottom:3px';h.textContent=title;w.appendChild(h);
  const sw=document.createElement('div');sw.style.cssText='display:flex;flex-wrap:wrap;gap:6px;align-items:center';
  const paint=()=>sw.querySelectorAll('button.sw').forEach(b=>b.classList.toggle('on',b.dataset.c===cur()));
  colors.forEach(c=>{const b=document.createElement('button');b.type='button';b.className='sw';b.dataset.c=c;b.title=c==='none'?'بدون هاله':c==='auto'?'هم‌رنگ عارضه':c;
   if(c==='none'){b.textContent='∅'}else if(c==='auto'){b.textContent='A';b.style.background='linear-gradient(135deg,#e6194b,#4363d8,#3cb44b)';b.style.color='#fff'}else b.style.background=c;
   b.onclick=()=>{set(c);paint();ap()};sw.appendChild(b)});
  const ci=document.createElement('input');ci.type='color';ci.className='swc';ci.value=/^#/.test(cur())?cur():'#000000';ci.onchange=()=>{set(ci.value);paint();ap()};sw.appendChild(ci);
  w.appendChild(sw);paint();return w};
 box.appendChild(pal('رنگ متن (پالت):',LAB_TXT.concat(['auto']),()=>lab.color,v=>{lab.color=v}));
 box.appendChild(pal('رنگ هاله‌ی دور متن:',LAB_HALO,()=>lab.halo,v=>{lab.halo=v}));
 const zr=document.createElement('input');zr.type='range';zr.min=8;zr.max=20;zr.step=1;zr.value=lab.minZoom;const zv=document.createElement('b');zv.textContent=lab.minZoom;
 zr.oninput=()=>{zv.textContent=zr.value};zr.onchange=()=>{lab.minZoom=+zr.value;ap()};
 const zl=document.createElement('label');zl.style.fontSize='13px';zl.append('حداقل زوم نمایش لیبل: ',zv,' ',zr);box.appendChild(row(zl));
 const note=document.createElement('div');note.style.cssText='font-size:11px;color:var(--mt)';note.textContent='لیبل‌های هم‌پوشان خودکار حذف می‌شوند (حداکثر ۱۲۰۰ لیبل در هر نما). برای دیدن لیبل‌های بیشتر، زوم کنید.';box.appendChild(note);
 function setT(){const el=document.getElementById('labt-'+L_.id);if(el)el.textContent=L_.lab&&L_.lab.on?'لیبل: '+(L_.lab.src==='expr'?'عبارت محاسباتی':'ستون «'+L_.lab.field+'»'):''}
 setT()}
