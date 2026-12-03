/* ---------- Fix features (geometry + topology) ---------- */
const fxHL=L.layerGroup().addTo(map),fxCmp=L.layerGroup().addTo(map),fxBefore=L.layerGroup(),fxAfter=L.layerGroup();let fxS=null,fxUndoD=null;
const FX_COL={feat:'#d500f9',spot:'#ff1744',before:'#ff6d00',after:'#00c853'};
const fxStyle=c=>({color:c,weight:6,opacity:.8,fillColor:c,fillOpacity:.18}),fxPt=c=>(f,ll)=>L.circleMarker(ll,{radius:9,color:c,weight:4,fillColor:'#fff',fillOpacity:.6});
const fxPad=()=>({paddingTopLeft:[40,70],paddingBottomRight:[40,Math.round(innerHeight*.5)],maxZoom:19});
/* draw the erroneous features (purple) and the exact error spots (red ring, tooltip = error type) BEFORE any correction */
function fxDrawIssues(list,peek){
 fxHL.clearLayers();fxCmp.clearLayers();fxBefore.clearLayers();fxAfter.clearLayers();
 const MAX=600,use=list.filter(i=>i.type!=='range').slice(0,MAX),fs=new Set();
 use.forEach(i=>{fs.add(i.f);if(i.other)fs.add(i.other)});
 if(!use.length)return;
 const fl=L.geoJSON({type:'FeatureCollection',features:[...fs]},{style:()=>fxStyle(FX_COL.feat),pointToLayer:fxPt(FX_COL.feat),interactive:false}).addTo(fxHL);
 let b=fl.getBounds();
 use.forEach(i=>{
  (i.pts&&i.pts.length?i.pts:[i.ll]).slice(0,50).forEach(p=>{
   if(!p||!isFinite(p[0])||!isFinite(p[1])||Math.abs(p[0])>180||Math.abs(p[1])>90)return;
   const ll=[p[1],p[0]];L.circleMarker(ll,{radius:11,color:FX_COL.spot,weight:3,fillColor:'#ffeb3b',fillOpacity:.55}).bindTooltip(FX_TYPES[i.type].t).addTo(fxHL);b.extend(ll)});
  if(i.type==='dangle'&&i.to&&i.ll)L.polyline([[i.ll[1],i.ll[0]],[i.to[1],i.to[0]]],{color:FX_COL.spot,weight:3,dashArray:'4 5',interactive:false}).addTo(fxHL);
  if(i.type==='overlap'&&i.shape)L.geoJSON(i.shape,{style:{color:FX_COL.spot,weight:2,fillColor:FX_COL.spot,fillOpacity:.45},interactive:false}).addTo(fxHL)});
 if(list.length>MAX)toast(`فقط ${MAX} مورد اول روی نقشه نشان داده شد`,4000);
 if(peek){map.invalidateSize();try{if(b.isValid())map.fitBounds(b,{paddingTopLeft:[40,70],paddingBottomRight:[40,110],maxZoom:19})}catch(e){}}
 else try{if(b.isValid())map.fitBounds(b,fxPad())}catch(e){}}
/* «نمایش»: کادر پایین می‌رود، نقشه روی محل خطاها زوم می‌شود و محل خطا نبض می‌زند */
function fxFocus(list){
 const use=list.filter(i=>i.type!=='range');
 if(!use.length)return toast('این نوع خطا مختصات قابل نمایش روی نقشه ندارد (مختصات خارج از بازه است)',4500);
 sheetPeek('sFix',true);
 toast('برای برگشت به فهرست، نوار پایین صفحه را لمس کنید یا بالا بکشید',4000);
 fxDrawIssues(list,true);
 const fs=[];
 use.slice(0,200).forEach(i=>{
  (i.pts&&i.pts.length?i.pts:[i.ll]).slice(0,20).forEach(p=>{if(p&&isFinite(p[0])&&isFinite(p[1])&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90)fs.push({type:'Feature',properties:{},geometry:{type:'Point',coordinates:[p[0],p[1]]}})});
  if(i.type==='overlap'&&i.shape)fs.push({type:'Feature',properties:{},geometry:i.shape.geometry||i.shape});
  else if(use.length<=40&&i.f&&i.f.geometry&&i.f.geometry.type!=='Point')fs.push({type:'Feature',properties:{},geometry:i.f.geometry})});
 setTimeout(()=>pulse(fs,{color:'#ff1744',ms:9000}),450)}
/* after the fix: original geometry (orange dashed) vs corrected geometry (green), toggle each */
function fxShowCompare(beforeG,geo,preSet,spots){
 fxHL.clearLayers();fxCmp.clearLayers();fxBefore.clearLayers();fxAfter.clearLayers();
 const cur=new Set(geo.features);
 beforeG.forEach(b=>L.geoJSON({type:'Feature',properties:{},geometry:b.geom},{style:()=>({color:FX_COL.before,weight:6,opacity:.95,dashArray:'9 6',fillColor:FX_COL.before,fillOpacity:.12}),pointToLayer:fxPt(FX_COL.before),interactive:false}).addTo(fxBefore));
 const aft=beforeG.map(b=>b.f).filter(f=>cur.has(f)).concat(geo.features.filter(f=>!preSet.has(f)));
 L.geoJSON({type:'FeatureCollection',features:aft},{style:()=>({color:FX_COL.after,weight:3,opacity:1,fillColor:FX_COL.after,fillOpacity:.15}),pointToLayer:(f,ll)=>L.circleMarker(ll,{radius:6,color:FX_COL.after,weight:3,fillColor:'#fff',fillOpacity:.8}),interactive:false}).addTo(fxAfter);
 spots.forEach(s=>{if(s.ll&&isFinite(s.ll[0])&&Math.abs(s.ll[0])<=180&&Math.abs(s.ll[1])<=90)L.circleMarker([s.ll[1],s.ll[0]],{radius:11,color:FX_COL.spot,weight:2,dashArray:'3 4',fill:false,interactive:false}).addTo(fxBefore)});
 fxCmp.addLayer(fxBefore);fxCmp.addLayer(fxAfter);
 const el=$('fxRes');el.innerHTML='';
 const box=document.createElement('div');box.className='lay';box.style.fontSize='13px';
 box.innerHTML=`<b>مقایسه‌ی قبل و بعد از اصلاح</b><br><label><input type="checkbox" checked data-g="b"> <span style="color:${FX_COL.before}">■ قبل از اصلاح (نارنجی خط‌چین) و محل خطا</span></label><br><label><input type="checkbox" checked data-g="a"> <span style="color:${FX_COL.after}">■ بعد از اصلاح (سبز)</span></label><div class="row"><button class="btn g" style="font-size:12px">حذف علامت‌های مقایسه</button></div>`;
 box.querySelectorAll('input').forEach(i=>i.onchange=()=>{const g=i.dataset.g==='b'?fxBefore:fxAfter;i.checked?fxCmp.addLayer(g):fxCmp.removeLayer(g)});
 box.querySelector('button').onclick=()=>{fxCmp.clearLayers();fxBefore.clearLayers();fxAfter.clearLayers();el.innerHTML=''};
 el.appendChild(box);
 try{const bb=fxBefore.getLayers().length?L.featureGroup(fxBefore.getLayers()).getBounds():null;if(bb&&bb.isValid())map.fitBounds(bb,fxPad())}catch(e){}}
function fxInit(){
 const el=$('fxLayer');el.innerHTML=layers.length?layers.map(l=>`<option value="${l.id}">${esc(l.name)} (${l.geo.features.length})</option>`).join(''):'<option value="">لایه‌ای نیست</option>';
 fxS=null;fxHL.clearLayers();fxCmp.clearLayers();fxBefore.clearLayers();fxAfter.clearLayers();$('fxRes').innerHTML='';$('fxInfo').textContent='لایه را انتخاب و «بررسی» را بزنید.';$('fxDo').style.display='none';
 $('fxCopy').onchange=()=>{$('fxTg').disabled=$('fxCopy').checked;if($('fxCopy').checked)$('fxTg').checked=false};$('fxCopy').onchange()}
const fxLay=()=>layers.find(l=>String(l.id)===$('fxLayer').value);
function fxTargets(L_){return layers.filter(l=>l!==L_&&l.on).map(l=>({L_:l,geo:l.geo}))}
$('fxScanB').onclick=async()=>{
 const L_=fxLay();if(!L_)return toast('یک لایه انتخاب کنید');
 $('fxInfo').textContent='در حال بررسی ...';await new Promise(r=>setTimeout(r,30));
 const tg=$('fxTg').checked?fxTargets(L_):[];
 const issues=fxScan(L_.geo,{endTol:S.fxEnd,targets:tg.map(x=>x.geo)});
 fxS={L_,issues,tg};fxRender()};
function fxRender(){
 const R=fxS,el=$('fxRes');fxHL.clearLayers();fxCmp.clearLayers();el.innerHTML='';
 const by={};R.issues.forEach(i=>(by[i.type]=by[i.type]||[]).push(i));
 const keys=Object.keys(by);
 /* انواع هندسه‌ی موجود در لایه */
 const kd={pt:0,ln:0,pg:0};
 R.L_.geo.features.forEach(f=>{const t=f.geometry&&f.geometry.type;if(!t)return;if(/Point/.test(t))kd.pt++;else if(/Line/.test(t))kd.ln++;else kd.pg++});
 const sec=[['عمومی (همه‌ی انواع)',['range'],true],['نقطه‌ای',['duppt'],kd.pt>0],['خطی و چندضلعی',['dupv','short'],kd.ln+kd.pg>0],['خطی',['dangle','cross','dupline'],kd.ln>0],['چندضلعی',['open','orient','kink','overlap'],kd.pg>0]].filter(x=>x[2]);
 const checked=sec.reduce((n,x)=>n+x[1].length,0),bad=sec.reduce((n,x)=>n+x[1].filter(k=>by[k]).length,0);
 $('fxInfo').innerHTML=`لایه‌ی «${esc(R.L_.name)}» — نقطه: <b>${kd.pt}</b> | خط: <b>${kd.ln}</b> | چندضلعی: <b>${kd.pg}</b><br><b>${checked}</b> نوع بررسی انجام شد: `+
  (R.issues.length?`<b style="color:#c0392b">${bad} نوع دارای خطا (${R.issues.length} مورد)</b> و ${checked-bad} نوع سالم`:'<b style="color:#27ae60">✔ هیچ خطایی پیدا نشد</b>');
 $('fxDo').style.display=keys.some(k=>FX_TYPES[k].fix)?'':'none';
 if(keys.length){const r=document.createElement('div');r.className='row';r.innerHTML='<button class="btn g" style="font-size:12px">نمایش همه‌ی خطاها روی نقشه</button>';r.firstChild.onclick=()=>fxFocus(R.issues);el.appendChild(r)}
 sec.forEach(([title,ks])=>{
  const h=document.createElement('div');h.style.cssText='font-weight:700;font-size:13px;margin:10px 0 4px;color:#1f3a4d';h.textContent='بررسی خطاهای '+title;el.appendChild(h);
  ks.forEach(k=>{
   const list=by[k]||[],row=document.createElement('div');row.className='lay';row.style.cssText='display:flex;gap:8px;align-items:center';
   if(!list.length){
    row.style.opacity='.8';
    row.innerHTML=`<span style="width:20px;flex:none;color:#27ae60;font-weight:700;text-align:center">✔</span><span style="flex:1;font-size:13px">${esc(FX_TYPES[k].t)}</span><span style="background:#27ae60;color:#fff;border-radius:12px;padding:1px 10px">0</span>`;
    el.appendChild(row);return}
   const can=FX_TYPES[k].fix,def=can&&k!=='dupline'&&k!=='kink';
   row.innerHTML=`<input type="checkbox" data-t="${k}" ${can?'':'disabled'} ${def?'checked':''} style="width:20px;height:20px;flex:none"><span style="flex:1;font-size:13px"><b>${esc(FX_TYPES[k].t)}</b><br><span style="font-size:11px;color:#666">${can?(k==='dupline'?'رفع = حذف خط تکراری (با تأیید)':k==='kink'?'رفع = شکستن به چندضلعی‌های معتبر':'قابل رفع خودکار'):'فقط گزارش'}</span></span><span style="background:#c0392b;color:#fff;border-radius:12px;padding:1px 10px">${list.length}</span><button class="btn g" style="padding:4px 10px;font-size:12px">نمایش</button>`;
   row.querySelector('button').onclick=()=>fxFocus(list);
   el.appendChild(row)})});
 if(keys.length){fxDrawIssues(R.issues);
  const n=document.createElement('div');n.style.cssText='font-size:12px;margin-top:6px';n.innerHTML='<span style="color:'+FX_COL.feat+'">■ عارضه‌ی دارای خطا</span> &nbsp; <span style="color:'+FX_COL.spot+'">◯ محل دقیق خطا</span> — با «نمایش» کادر پایین می‌رود و محل خطا روی نقشه چشمک می‌زند';el.appendChild(n)}}
$('fxDo').onclick=async()=>{
 const R=fxS;if(!R)return;
 const types=[...$('fxRes').querySelectorAll('input[data-t]:checked')].map(i=>i.dataset.t);
 if(!types.length)return toast('حداقل یک نوع خطا را برای رفع تیک بزنید');
 const copy=$('fxCopy').checked;
 const sel=R.issues.filter(i=>types.includes(i.type));
 fxDrawIssues(sel);await new Promise(r=>setTimeout(r,300));
 {const ex=[];if(types.includes('dupline'))ex.push('خطوط تکراری حذف می‌شوند.');if(!copy)ex.push('اصلاح مستقیماً روی خود لایه انجام می‌شود (با امکان «بازگردانی آخرین اصلاح»).');
 if(!await dlg(`${new Set(sel.map(i=>i.f)).size} عارضه (بنفش) و ${sel.length} محل خطا (حلقه قرمز) روی نقشه نشان داده شد.`+(ex.length?'\n'+ex.join('\n'):'')+'\nاصلاح انجام شود؟'))return}
 const L0=R.L_;let geo,L_=L0,tg=R.tg;
 if(copy){geo=JSON.parse(JSON.stringify(L0.geo));tg=[]}
 else{geo=L0.geo;fxUndoD={L_:L0,json:JSON.stringify(L0.geo),others:R.tg.map(x=>({L_:x.L_,json:JSON.stringify(x.geo)}))}}
 const issues=copy?fxScan(geo,{endTol:S.fxEnd,types,targets:[]}):R.issues;
 const useI=issues.filter(i=>types.includes(i.type)),beforeG=[...new Set(useI.map(i=>i.f))].map(f=>({f,geom:JSON.parse(JSON.stringify(f.geometry))})),preSet=new Set(geo.features),spots=useI.map(i=>({ll:i.ll&&i.ll.slice?i.ll.slice():null}));
 const res=fxApply(geo,issues,types,{});
 /* اصلاح یک نوع خطا ممکن است خطای تازه بسازد (مثلاً شکستن پاپیون ← جهت حلقه، گره‌گذاری ← رأس تکراری)؛ تا پایدار شدن تکرار می‌شود */
 let passes=1;
 for(;passes<8;passes++){
  const again=fxScan(geo,{endTol:S.fxEnd,types,targets:copy?[]:R.tg.map(x=>x.geo)}).filter(i=>types.includes(i.type));
  if(!again.length)break;
  const r2=fxApply(geo,again,types,{});
  if(!r2.fixed)break;
  res.fixed+=r2.fixed}
 let outL=L0;
 if(copy){
  const N=mkLayer(L0.name+' (اصلاح‌شده)',geo,true,{id:++lid,color:L0.color||'#8e44ad',icon:L0.icon||'circle',on:true});saveL(N);renderList();outL=N;
  toast(`${res.fixed} مورد اصلاح شد — لایه‌ی «${N.name}» ساخته شد`,6000)}
 else{
  rebuild(L0);R.tg.forEach(x=>rebuild(x.L_));$('fxUndo').disabled=false;
  toast(`${res.fixed} مورد اصلاح شد — «بازگردانی آخرین اصلاح» در دسترس است`,6000)}
 fxShowCompare(beforeG,geo,preSet,spots);$('fxDo').style.display='none';fxS=null;
 /* بررسی خودکار پس از اصلاح: نیازی به «بررسی» دوباره نیست */
 const tgs=copy?[]:R.tg,left=fxScan(geo,{endTol:S.fxEnd,targets:tgs.map(x=>x.geo)}),lby={};
 left.forEach(i=>lby[i.type]=(lby[i.type]||0)+1);
 const lk=Object.keys(lby),fx0=left.filter(i=>FX_TYPES[i.type].fix&&types.includes(i.type)).length;
 $('fxInfo').innerHTML=`<b>انجام شد</b> — ${res.fixed} اصلاح در ${passes} مرحله. بررسی خودکار پس از اصلاح: `+(left.length?`<b style="color:#c0392b">${left.length} مورد باقی مانده</b>`:'<b style="color:#27ae60">✔ هیچ خطایی باقی نماند</b>');
 const sb=document.createElement('div');sb.className='lay';sb.style.fontSize='13px';
 sb.innerHTML=`<b>نتیجه‌ی بررسی مجدد (پس از اصلاح)</b>`+(lk.length?lk.map(k=>{const why=!FX_TYPES[k].fix?'فقط گزارش؛ خودکار رفع نمی‌شود':!types.includes(k)?'برای رفع انتخاب نشده بود':'نیاز به بررسی دستی';return`<div style="display:flex;gap:8px;margin-top:4px"><span style="flex:1">${esc(FX_TYPES[k].t)}<br><span style="font-size:11px;color:#666">${why}</span></span><span style="background:#c0392b;color:#fff;border-radius:12px;padding:1px 10px;height:20px">${lby[k]}</span></div>`}).join(''):'<div style="color:#27ae60;margin-top:4px">✔ همه‌ی انواع خطای نقطه‌ای، خطی و چندضلعی سالم است.</div>')+(lk.length?'<div class="row"><button class="btn g" style="font-size:12px">نمایش فهرست کامل و رفع موارد باقی‌مانده</button></div>':'');
 const bb=sb.querySelector('button');if(bb)bb.onclick=()=>{fxS={L_:outL,issues:left,tg:tgs};fxCmp.clearLayers();fxRender()};
 $('fxRes').appendChild(sb)};
$('fxUndo').onclick=()=>{
 const u=fxUndoD;if(!u)return toast('چیزی برای بازگردانی نیست');
 u.L_.geo=JSON.parse(u.json);rebuild(u.L_);u.others.forEach(o=>{o.L_.geo=JSON.parse(o.json);rebuild(o.L_)});
 fxUndoD=null;$('fxUndo').disabled=true;fxCmp.clearLayers();fxBefore.clearLayers();fxAfter.clearLayers();toast('آخرین اصلاح بازگردانی شد')};
$('fxSnapB').onclick=()=>openSheet('sSnap','sFix');
