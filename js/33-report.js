/* ---------- Reports: charts, dynamic table, calculated fields, XLSX and A4 print ---------- */
const RP={ready:false,layerId:null,fields:[],columns:[],rows:[],allRows:[],groups:[],selected:null,chart:null,chartGeom:null};
const rpEsc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rpNum=v=>{if(typeof v==='number')return Number.isFinite(v)?v:null;if(v===null||v===undefined||v==='')return null;const n=Number(String(v).replace(/,/g,'').trim());return Number.isFinite(n)?n:null};
function rpInit(){
 const ls=$('rpLayers'),tl=$('rpTableLayer');
 const old=new Set([...ls.querySelectorAll('input:checked')].map(i=>i.value)),oldT=tl.value;
 ls.innerHTML=layers.length?layers.map(l=>`<label class="rp-chk"><input type="checkbox" value="${rpEsc(l.id)}" ${old.has(String(l.id))?'checked':''}><span>${rpEsc(l.name)} <small>(${(l.geo.features||[]).length})</small></span></label>`).join(''):'<span class="rep-note">لایه‌ای بارگذاری نشده است.</span>';
 tl.innerHTML=layers.map(l=>`<option value="${rpEsc(l.id)}">${rpEsc(l.name)}</option>`).join('');
 if(oldT&&layers.some(l=>String(l.id)===oldT))tl.value=oldT;
 if(!ls.querySelector('input:checked')&&layers.length){const f=ls.querySelector('input');if(f)f.checked=true}
 rpFieldsRefresh();
 if(!RP.ready){RP.ready=true;
  $('rpTabs').onclick=e=>{const b=e.target.closest('button');if(b)rpTab(b.dataset.t)};
  $('rpTypes').onclick=e=>{const b=e.target.closest('button');if(!b)return;$('rpType').value=b.dataset.t;rpTypeUI()};
  $('rpAgg').onchange=rpTypeUI;
  $('rpTableLayer').onchange=()=>rpLoadTableFields();
  $('rpLoadCols').onclick=()=>rpLoadTableFields();
  $('rpAddField').onclick=()=>{const f=$('rpField').value;if(f)rpAddColumn({name:f,field:f})};
  $('rpAddCalc').onclick=()=>{const name=$('rpCalcName').value.trim(),expr=$('rpCalcExpr').value.trim();if(!name||!expr)return toast('نام ستون و فرمول را وارد کنید');try{rpCalc(expr.replace(/\[[^\]]+\]/g,'1'),{});}catch(e){return toast('فرمول نامعتبر است: '+e.message)}rpAddColumn({name,expr});$('rpCalcName').value='';$('rpCalcExpr').value=''};
  $('rpDraw').onclick=rpDrawChart;$('rpClear').onclick=()=>{RP.selected=null;rpBuildRows();rpRenderTable();rpDrawChart()};
  $('rpResetFilter').onclick=()=>{RP.selected=null;$('rpTableSearch').value='';rpBuildRows();rpRenderTable()};
  $('rpTableSearch').oninput=rpRenderTable;
  $('rpExcel').onclick=rpExportExcel;$('rpPdf').onclick=rpExportPdf;
  $('rpCanvas').addEventListener('click',rpChartClick);
  $('rpLegend').addEventListener('click',e=>{const g=e.target.closest('[data-gi]');if(g)rpSelectGroup(+g.dataset.gi)});
  $('rpSaveDef').onclick=rpSaveDefinition;$('rpLoadDef').onclick=rpLoadDefinition;$('rpDelDef').onclick=rpDeleteDefinition;rpRefreshDefinitions();
  $('rpLayers').addEventListener('change',()=>{const first=rpSelectedLayers()[0];if(first)$('rpTableLayer').value=String(first.id);rpFieldsRefresh();rpLoadTableFields(true)});
 }
 rpTypeUI();
 if(!RP.columns.length)rpLoadTableFields(true);
}
function rpTab(t){
 document.querySelectorAll('#rpTabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));
 $('rpPaneChart').hidden=t!=='chart';$('rpPaneTable').hidden=t!=='table';$('rpPaneOut').hidden=t!=='out';
 if(t==='chart'&&RP.chart)setTimeout(()=>rpPaintChart(),30);
 if(t==='table')rpRenderTable()}
function rpTypeUI(){
 const t=$('rpType').value,cnt=$('rpAgg').value==='count';
 document.querySelectorAll('#rpTypes button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));
 $('rpYs').style.opacity=cnt?.45:1;
 $('rpYHint').textContent=cnt?'با روش «تعداد عوارض» نیازی به ستون مقدار نیست؛ برای چند ستون، روش تجمیع را روی جمع/میانگین/... بگذارید.'
  :t==='pie'?'نمودار دایره‌ای فقط یک ستون مقدار دارد (اولین ستون تیک‌خورده). برای چند ستون «دونات» یا «میله‌ای» را انتخاب کنید.'
  :t==='scatter'?'نمودار پراکندگی: ستون X و فقط یک ستون مقدار (عددی) لازم است.'
  :t==='doughnut'?'در دونات، هر ستون مقدار یک حلقه‌ی جدا می‌سازد (حلقه‌ی بیرونی = ستون اول).'
  :'می‌توانید چند ستون مقدار را تیک بزنید؛ هر ستون یک سری رنگی با لژند جدا می‌شود.'}

function rpSelectedLayers(){const ids=[...$('rpLayers').querySelectorAll('input:checked')].map(o=>o.value);return layers.filter(l=>ids.includes(String(l.id)))}
function rpFieldsRefresh(){
 const ls=rpSelectedLayers(),set=new Set();ls.forEach(l=>(l.geo.features||[]).forEach(f=>Object.keys(f.properties||{}).forEach(k=>set.add(k))));
 const fs=[...set];RP.fields=fs;
 const xe=$('rpX'),xv=xe.value;xe.innerHTML='<option value="">— نام لایه (بدون ستون) —</option>'+fs.map(f=>`<option value="${rpEsc(f)}">${rpEsc(f)}</option>`).join('');
 if(fs.includes(xv))xe.value=xv;else if(fs.length)xe.value=fs[0];
 const oldY=new Set([...$('rpYs').querySelectorAll('input:checked')].map(i=>i.value));
 const nums=fs.filter(k=>ls.some(l=>(l.geo.features||[]).some(f=>rpNum((f.properties||{})[k])!==null)));
 $('rpYs').innerHTML=nums.length?nums.map(k=>`<label class="rp-chk"><input type="checkbox" value="${rpEsc(k)}" ${oldY.has(k)?'checked':''}><span>${rpEsc(k)}</span></label>`).join(''):'<span class="rep-note">در لایه‌های انتخابی ستون عددی نیست؛ فقط «تعداد عوارض» قابل استفاده است.</span>';
 if(nums.length&&!$('rpYs').querySelector('input:checked'))$('rpYs').querySelector('input').checked=true;
 if(!RP.layerId&&ls.length)RP.layerId=ls[0].id;
}
function rpLayer(){return layers.find(l=>String(l.id)===String($('rpTableLayer').value))||layers.find(l=>String(l.id)===String(RP.layerId))}
function rpLoadTableFields(silent){
 const l=rpLayer();if(!l)return toast('ابتدا یک لایه بارگذاری کنید');
 const changed=RP.layerId!==null&&String(RP.layerId)!==String(l.id);if(changed)RP.columns=[];
 RP.layerId=l.id;const fs=new Set();(l.geo.features||[]).forEach(f=>Object.keys(f.properties||{}).forEach(k=>fs.add(k)));
 const el=$('rpField');el.innerHTML=[...fs].map(f=>`<option value="${rpEsc(f)}">${rpEsc(f)}</option>`).join('');
 if(!RP.columns.length)RP.columns=[...fs].map(f=>({name:f,field:f}));
 rpBuildRows();rpRenderColumns();rpRenderTable();if(silent!==true)toast('ستون‌های لایه بارگذاری شد');
}
function rpAddColumn(c){if(RP.columns.some(x=>x.name===c.name))return toast('این نام ستون قبلاً اضافه شده است');RP.columns.push(c);rpBuildRows();rpRenderColumns();rpRenderTable()}
function rpRemoveColumn(i){RP.columns.splice(i,1);rpBuildRows();rpRenderColumns();rpRenderTable()}
function rpCalc(expr,row){
 const toks=[];let i=0;
 while(i<expr.length){const s=expr.slice(i);if(/^\s+/.test(s)){i+=s.match(/^\s+/)[0].length;continue}
  let m;if((m=/^\[([^\]]+)\]/.exec(s))){toks.push({t:'v',v:m[1]});i+=m[0].length;continue}
  if((m=/^(?:\d+(?:\.\d*)?|\.\d+)/.exec(s))){toks.push({t:'n',v:+m[0]});i+=m[0].length;continue}
  if('+-*/()'.includes(s[0])){toks.push({t:s[0]});i++;continue}
  throw new Error('عبارت ناشناخته در فرمول')}
 let p=0;function atom(){const t=toks[p++];if(!t)throw new Error('فرمول ناقص است');if(t.t==='n')return t.v;if(t.t==='v'){if(!(t.v in row))throw new Error('فیلد «'+t.v+'» در این عارضه موجود نیست');const n=rpNum(row[t.v]);if(n===null)throw new Error('مقدار فیلد «'+t.v+'» عددی نیست');return n}if(t.t==='('){const v=add();if(!toks[p]||toks[p++].t!==')')throw new Error('پرانتز بسته نشده است');return v}if(t.t==='-')return-atom();if(t.t==='+')return atom();throw new Error('فرمول نامعتبر است')}
 function mul(){let v=atom();while(toks[p]&&['*','/'].includes(toks[p].t)){const op=toks[p++].t,b=atom();v=op==='*'?v*b:(b===0?null:v/b)}return v}
 function add(){let v=mul();while(toks[p]&&['+','-'].includes(toks[p].t)){const op=toks[p++].t,b=mul();v=op==='+'?v+b:v-b}return v}
 const out=add();if(p!==toks.length)throw new Error('بخش اضافه در فرمول');return Number.isFinite(out)?out:null;
}
function rpBuildRows(){
 const l=rpLayer();if(!l){RP.rows=[];return}
 RP.layerId=l.id;RP.allRows=(l.geo.features||[]).map((f,i)=>{const p=Object.assign({},f.properties||{});return{_i:i,_feature:f,_p:p}});
 RP.rows=RP.allRows.map(r=>{const o={};RP.columns.forEach(c=>{if(c.field)o[c.name]=r._p[c.field];else{try{o[c.name]=rpCalc(c.expr,r._p)}catch(e){o[c.name]=null}}});return Object.assign(r,o)});
 RP.baseRows=RP.rows;RP.baseAllRows=RP.allRows;
}
function rpRowsForGroup(items){
 RP.allRows=items.map((it,i)=>({_i:i,_feature:it.f,_p:it.p,_layerName:it.layer}));
 RP.rows=RP.allRows.map(r=>{const o={};RP.columns.forEach(c=>{if(c.field)o[c.name]=r._p[c.field];else{try{o[c.name]=rpCalc(c.expr,r._p)}catch(e){o[c.name]=null}}});return Object.assign(r,o)});
}
function rpRenderColumns(){
 $('rpColumns').innerHTML=RP.columns.map((c,i)=>`<span class="rep-col-chip">${rpEsc(c.name)}${c.expr?' (محاسباتی)':''}<button type="button" data-rm="${i}" aria-label="حذف ستون">×</button></span>`).join('')||'<span class="rep-note">هنوز ستونی برای جدول انتخاب نشده است.</span>';
 $('rpColumns').querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>rpRemoveColumn(+b.dataset.rm));
}
function rpFilteredRows(){
 const q=$('rpTableSearch').value.trim().toLocaleLowerCase('fa'),sel=RP.selected;
 return RP.rows.filter(r=>(!sel||String(r._p?.[RP.chart.x]??'بدون مقدار')===String(sel))&&(!q||RP.columns.some(c=>String(r[c.name]??'').toLocaleLowerCase('fa').includes(q))));
}
function rpColSum(rows,name){
 let s=0,n=0,bad=0;
 rows.forEach(r=>{const v=r[name];if(v===null||v===undefined||v==='')return;const x=rpNum(v);if(x===null)bad++;else{s+=x;n++}});
 return n&&!bad?s:null}
const rpFe=n=>n===null||n===undefined||!isFinite(n)?'':String(Math.round(n*10000)/10000);
const rpF=n=>n===null||n===undefined||!isFinite(n)?'':(Math.round(n*10000)/10000).toLocaleString('fa-IR',{maximumFractionDigits:4});
function rpRenderTable(){
 if(!RP.rows.length)rpBuildRows();
 const rows=rpFilteredRows(),cols=RP.columns;
 $('rpTableInfo').textContent=`${rows.length.toLocaleString('fa-IR')} ردیف × ${cols.length.toLocaleString('fa-IR')} ستون (از ${RP.rows.length.toLocaleString('fa-IR')} عارضه)${RP.selected!==null?' — فیلتر نمودار: '+RP.selected:''}`;
 const sums=cols.map(c=>rpColSum(rows,c.name));
 $('rpTableWrap').innerHTML=cols.length?`<table class="rep-table"><thead><tr>${cols.map(c=>`<th>${rpEsc(c.name)}</th>`).join('')}</tr></thead><tbody>${rows.slice(0,5000).map(r=>`<tr data-ri="${r._i}">${cols.map(c=>`<td>${rpEsc(r[c.name]??'')}</td>`).join('')}</tr>`).join('')}</tbody><tfoot><tr>${cols.map((c,i)=>`<td${sums[i]!==null?' class="n"':''}>${i===0&&sums[i]===null?'مجموع':sums[i]!==null?(i===0?'مجموع: ':'')+rpFe(sums[i]):''}</td>`).join('')}</tr></tfoot></table>`:'<div class="rep-note">ستون‌های جدول را انتخاب کنید.</div>';
 if(rows.length>5000)$('rpTableInfo').textContent+=' — برای نمایش روان، ۵۰۰۰ ردیف نخست نمایش داده شده است (مجموع روی همه‌ی ردیف‌ها محاسبه شده).';
 $('rpTableWrap').querySelectorAll('tr[data-ri]').forEach(tr=>tr.onclick=()=>rpShowDetail(+tr.dataset.ri));
}
function rpShowDetail(i){
 const r=RP.allRows[i];if(!r)return;const p=r._p,html=Object.keys(p).map(k=>`<div><b>${rpEsc(k)}:</b> ${rpEsc(typeof p[k]==='object'?JSON.stringify(p[k]):p[k])}</div>`).join('');
 $('rpDetail').innerHTML=`<div class="row" style="justify-content:space-between"><b>جزئیات عارضه #${i+1}</b><button class="btn g" id="rpDetailClose">بستن</button></div>${html||'این عارضه ویژگی توصیفی ندارد.'}`;
 $('rpDetail').style.display='block';$('rpDetailClose').onclick=()=>$('rpDetail').style.display='none';
 try{const L_=rpLayer(),f=r._feature;if(L_&&f&&f.geometry){const b=turf.bbox(f);map.fitBounds([[b[1],b[0]],[b[3],b[2]]],{maxZoom:17});if($('rpRowPopup').checked){const cc=turf.centerOfMass(f).geometry.coordinates;const pop=Object.keys(p).slice(0,12).map(k=>`<div><b>${rpEsc(k)}:</b> ${rpEsc(p[k])}</div>`).join('');L.popup({maxWidth:300}).setLatLng([cc[1],cc[0]]).setContent(`<div dir="rtl"><b>جزئیات عارضه</b>${pop}</div>`).openOn(map)}}}catch(e){}
}
const RP_COL=['#1976d2','#e67e22','#16a085','#8e44ad','#d35400','#2c9c69','#c0392b','#607d8b','#b7950b','#5c6bc0'];
const RP_TYPE_NAME={bar:'نمودار میله‌ای',line:'نمودار خطی',pie:'نمودار دایره‌ای',doughnut:'نمودار دونات',area:'نمودار سطحی',scatter:'نمودار پراکندگی'};
function rpAggFn(agg,a,cnt){return agg==='count'?cnt:agg==='sum'?a.reduce((s,n)=>s+n,0):agg==='avg'?(a.length?a.reduce((s,n)=>s+n,0)/a.length:0):agg==='min'?(a.length?Math.min(...a):0):(a.length?Math.max(...a):0)}
function rpAggregate(){
 const ls=rpSelectedLayers(),x=$('rpX').value,agg=$('rpAgg').value,type=$('rpType').value,arr=[];
 let ys=[...$('rpYs').querySelectorAll('input:checked')].map(i=>i.value);
 ls.forEach(l=>(l.geo.features||[]).forEach(f=>arr.push({layer:l.name,p:f.properties||{},f})));
 if(type==='pie'||type==='scatter')ys=ys.slice(0,1);
 const series=agg==='count'?[{name:'تعداد عوارض',key:null}]:ys.map(k=>({name:k,key:k}));
 let groups;
 if(type==='scatter'){
  const k=series[0]&&series[0].key;
  groups=arr.map(r=>({label:String(r.p[x]??''),xNum:rpNum(r.p[x]),value:k?rpNum(r.p[k]):null,count:1,items:[r]})).filter(g=>g.xNum!==null&&g.value!==null);
  groups.forEach(g=>{g.vals=[g.value];g.vs=[[g.value]]});
 }else{
  const m=new Map();
  arr.forEach(r=>{const k=String(x?(r.p[x]??'بدون مقدار'):(r.layer||'همه'));if(!m.has(k))m.set(k,{label:k,vs:series.map(()=>[]),count:0,items:[]});const g=m.get(k);g.count++;g.items.push(r);series.forEach((s,si)=>{if(s.key){const n=rpNum(r.p[s.key]);if(n!==null)g.vs[si].push(n)}})});
  groups=[...m.values()];
  groups.forEach(g=>{g.vals=series.map((s,si)=>rpAggFn(agg,g.vs[si],g.count));g.value=g.vals[0]});
 }
 return{groups,x,series,agg,type,total:arr.length}
}
function rpDrawChart(){
 if(!rpSelectedLayers().length)return toast('حداقل یک لایه انتخاب کنید');
 const d=rpAggregate();
 if(d.agg!=='count'&&!d.series.length)return toast('حداقل یک ستون مقدار (عددی) را تیک بزنید یا روش «تعداد عوارض» را انتخاب کنید');
 if(!d.groups.length)return toast(d.type==='scatter'?'برای نمودار پراکندگی، ستون X و یک ستون مقدار عددی انتخاب کنید':'داده‌ای برای نمودار وجود ندارد');
 if(d.type!=='scatter'&&d.groups.length>40){d.groups.sort((a,b)=>(b.value||0)-(a.value||0));d.groups=d.groups.slice(0,40);toast('فقط ۴۰ دسته‌ی بزرگ‌تر نمایش داده شد',4000)}
 RP.chart=d;RP.selected=null;
 $('rpChartTitle').textContent=RP_TYPE_NAME[d.type]+' — '+d.total.toLocaleString('fa-IR')+' عارضه';
 rpPaintChart();rpChartTable();rpBuildRows();rpRenderTable();
 $('rpChartDetail').style.display='none';
}
function rpFmtShort(n){const a=Math.abs(n);return a>=1e9?(n/1e9).toFixed(1)+'B':a>=1e6?(n/1e6).toFixed(1)+'M':a>=1e4?(n/1e3).toFixed(1)+'K':(Math.round(n*100)/100).toString()}
function rpPaintChart(cv,W,H){
 const d=RP.chart;if(!d)return;
 const c=cv||$('rpCanvas'),ctx=c.getContext('2d');
 const w=W||Math.max(300,c.clientWidth||300),h=H||Math.max(240,c.clientHeight||260),ratio=cv?1:Math.min(2,window.devicePixelRatio||1);
 c.width=w*ratio;c.height=h*ratio;ctx.setTransform(ratio,0,0,ratio,0,0);ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);
 const G=[];if(!cv)RP.chartGeom=G;
 const type=d.type,ns=d.series.length,ng=d.groups.length;
 ctx.textBaseline='alphabetic';
 if(type==='pie'||type==='doughnut'){
  const cx=w/2,cy=h/2,R=Math.min(w,h)*.44,hole=type==='doughnut'?R*.4:0,rings=type==='doughnut'?ns:1,rw=(R-hole)/rings;
  for(let ri=0;ri<rings;ri++){
   const r1=hole+rw*ri+(ri?1.5:0),r2=hole+rw*(ri+1)-1.5,vals=d.groups.map(g=>Math.max(0,g.vals[ri]||0)),sum=vals.reduce((a,b)=>a+b,0);
   if(!sum)continue;let a=-Math.PI/2;
   d.groups.forEach((g,i)=>{const da=vals[i]/sum*Math.PI*2;if(da<=0)return;
    ctx.beginPath();
    if(type==='pie'){ctx.moveTo(cx,cy);ctx.arc(cx,cy,r2,a,a+da)}else{ctx.arc(cx,cy,r2,a,a+da);ctx.arc(cx,cy,r1,a+da,a,true)}
    ctx.closePath();ctx.fillStyle=RP_COL[i%RP_COL.length];ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle='#fff';ctx.stroke();
    G.push({kind:'arc',a,a2:a+da,cx,cy,r1:type==='pie'?0:r1,r2,i});a+=da})}
  if(type==='doughnut'){
   ctx.textAlign='center';ctx.fillStyle='#26352d';ctx.font='bold 13px Tahoma';
   const tot=d.groups.reduce((s,g)=>s+Math.max(0,g.vals[0]||0),0);
   ctx.fillText(ns>1?ns+' حلقه':rpFmtShort(tot),cx,cy+(ns>1?4:-1));
   if(ns===1){ctx.font='10px Tahoma';ctx.fillStyle='#59665f';ctx.fillText(d.agg==='count'?'عارضه':'جمع',cx,cy+14)}}
  return;
 }
 const left=46,right=12,top=14,bottom=ng>1?58:34,gw=w-left-right,gh=h-top-bottom,step=gw/Math.max(1,ng);
 const all=d.groups.flatMap(g=>g.vals.map(v=>Math.max(0,v||0))),max=Math.max(1,...all);
 ctx.strokeStyle='#d9e1dc';ctx.fillStyle='#53635a';ctx.font='10px Tahoma';ctx.textAlign='right';ctx.lineWidth=1;
 for(let j=0;j<=4;j++){const y=top+gh*j/4;ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(w-right,y);ctx.stroke();ctx.fillText(rpFmtShort(max*(4-j)/4),left-5,y+3)}
 const lab=(i,x)=>{const every=Math.ceil(ng/(Math.floor(gw/26)||1));if(i%every)return;ctx.save();ctx.translate(x,h-bottom+10);ctx.rotate(-Math.PI/5);ctx.textAlign='right';ctx.fillStyle='#37443d';ctx.font='10px Tahoma';ctx.fillText(d.groups[i].label.slice(0,18),0,0);ctx.restore()};
 if(type==='scatter'){
  const xs=d.groups.map(g=>g.xNum),ys=d.groups.map(g=>g.value),xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(0,...ys),ymax=Math.max(1,...ys),xr=Math.max(1e-9,xmax-xmin),yr=Math.max(1e-9,ymax-ymin);
  d.groups.forEach((g,i)=>{const px=left+(g.xNum-xmin)/xr*gw,py=top+gh-(g.value-ymin)/yr*gh;ctx.beginPath();ctx.arc(px,py,5,0,Math.PI*2);ctx.fillStyle=RP_COL[0];ctx.globalAlpha=.8;ctx.fill();ctx.globalAlpha=1;G.push({kind:'point',x:px,y:py,r:9,i})});
  return;
 }
 if(type==='bar'){
  const bw=Math.max(6,step*.78),bi=bw/ns;
  d.groups.forEach((g,i)=>{
   const x0=left+step*i+(step-bw)/2;
   g.vals.forEach((v,si)=>{const bh=gh*Math.max(0,v||0)/max,x=x0+si*bi,y=top+gh-bh;ctx.fillStyle=RP_COL[si%RP_COL.length];ctx.fillRect(x+.5,y,Math.max(2,bi-1),bh)});
   G.push({kind:'rect',x:x0,y:top,w:bw,h:gh,i});lab(i,left+step*(i+.5))});
  return;
 }
 /* line / area: one polyline per series */
 for(let si=0;si<ns;si++){
  const col=RP_COL[si%RP_COL.length],pts=d.groups.map((g,i)=>({x:left+step*(i+.5),y:top+gh*(1-Math.max(0,g.vals[si]||0)/max)}));
  if(type==='area'){ctx.beginPath();ctx.moveTo(pts[0].x,top+gh);pts.forEach(p=>ctx.lineTo(p.x,p.y));ctx.lineTo(pts[pts.length-1].x,top+gh);ctx.closePath();ctx.globalAlpha=.2;ctx.fillStyle=col;ctx.fill();ctx.globalAlpha=1}
  ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.strokeStyle=col;ctx.lineWidth=2.2;ctx.stroke();
  pts.forEach(p=>{ctx.beginPath();ctx.arc(p.x,p.y,3.6,0,Math.PI*2);ctx.fillStyle=col;ctx.fill()})}
 d.groups.forEach((g,i)=>{G.push({kind:'rect',x:left+step*i,y:top,w:step,h:gh,i});lab(i,left+step*(i+.5))});
 if(!cv)rpLegend();
}
function rpLegend(){
 const d=RP.chart,el=$('rpLegend');if(!d){el.innerHTML='';return}
 if(d.type==='pie'||d.type==='doughnut'){
  const sums=d.series.map((s,si)=>d.groups.reduce((a,g)=>a+Math.max(0,g.vals[si]||0),0)||1);
  el.innerHTML=d.groups.map((g,i)=>`<span class="lg" data-gi="${i}"><i style="background:${RP_COL[i%RP_COL.length]}"></i><span>${rpEsc(g.label)} <small>${g.vals.map((v,si)=>rpF(v)).join(' | ')} (${Math.round(Math.max(0,g.vals[0]||0)/sums[0]*1000)/10}٪)</small></span></span>`).join('')
   +(d.type==='doughnut'&&d.series.length>1?`<div style="flex:1 1 100%;font-size:12px;color:var(--mt,#59665f)">حلقه‌ها از بیرون به داخل: ${d.series.map(s=>rpEsc(s.name)).join(' ← ')}</div>`:'');
 }else if(d.type==='scatter'){
  el.innerHTML=`<span class="lg"><i style="background:${RP_COL[0]};border-radius:50%"></i><span>${rpEsc(d.series[0].name)} (محور Y) نسبت به ${rpEsc(d.x||'X')}</span></span>`;
 }else{
  el.innerHTML=d.series.map((s,si)=>`<span class="lg"><i style="background:${RP_COL[si%RP_COL.length]}"></i><span>${rpEsc(s.name)}${d.agg!=='count'?' <small>('+({sum:'جمع',avg:'میانگین',min:'کمینه',max:'بیشینه'})[d.agg]+')</small>':''}</span></span>`).join('');
 }
}
/* جدول داده‌های نمودار (پایین هر نمودار) با سطر مجموع */
function rpChartTable(){
 const d=RP.chart,box=$('rpCtBox');if(!d){box.style.display='none';return}
 rpLegend();
 const pct=d.type==='pie'||d.type==='doughnut',cnt=d.agg==='count';
 const head=[d.x||'دسته','تعداد عوارض'].concat(cnt?[]:d.series.map(s=>s.name)).concat(pct?['درصد']:[]);
 const sum0=d.groups.reduce((a,g)=>a+Math.max(0,g.vals[0]||0),0)||1;
 const body=d.groups.map(g=>[g.label,g.count].concat(cnt?[]:g.vals).concat(pct?[Math.round(Math.max(0,g.vals[0]||0)/sum0*1000)/10+'٪']:[]));
 const totals=[({count:'مجموع',sum:'مجموع',avg:'میانگین کل',min:'کمینه‌ی کل',max:'بیشینه‌ی کل'})[d.agg],d.groups.reduce((a,g)=>a+g.count,0)];
 if(!cnt)d.series.forEach((s,si)=>{const all=d.groups.flatMap(g=>g.vs[si]);totals.push(d.agg==='sum'?all.reduce((a,b)=>a+b,0):d.agg==='avg'?(all.length?all.reduce((a,b)=>a+b,0)/all.length:0):d.agg==='min'?(all.length?Math.min(...all):0):(all.length?Math.max(...all):0))});
 if(pct)totals.push(d.groups.length?'۱۰۰٪':'');
 RP.chartTable={head,body,totals};
 const cell=(v,i)=>typeof v==='number'?`<td class="n">${rpF(v)}</td>`:`<td>${rpEsc(v)}</td>`;
 $('rpCtWrap').innerHTML=`<table class="rep-table"><thead><tr>${head.map(h=>`<th>${rpEsc(h)}</th>`).join('')}</tr></thead><tbody>${body.map((r,ri)=>`<tr data-gi="${ri}">${r.map(cell).join('')}</tr>`).join('')}</tbody><tfoot><tr>${totals.map(cell).join('')}</tr></tfoot></table>`;
 $('rpCtWrap').querySelectorAll('tr[data-gi]').forEach(tr=>tr.onclick=()=>rpSelectGroup(+tr.dataset.gi));
 $('rpCtInfo').textContent=`${body.length.toLocaleString('fa-IR')} سطر × ${head.length.toLocaleString('fa-IR')} ستون — سطر آخر: ${totals[0]}`;
 box.style.display='block';
}
function rpSelectGroup(hit){
 const d=RP.chart;if(!d)return;const g=d.groups[hit];if(!g)return;
 RP.selected=g.label;$('rpTableSearch').value='';rpRowsForGroup(g.items);rpRenderTable();
 $('rpChartInfo').textContent=`${g.label}: ${g.count.toLocaleString('fa-IR')} عارضه — ${d.series.map((s,si)=>s.name+' = '+rpF(g.vals[si])).join(' | ')} (در «جدول‌ساز» به همین دسته محدود شد)`;
 const list=g.items.slice(0,30).map((it,i)=>`<div>${i+1}. ${rpEsc(it.p.name||it.p.نام||it.p.id||'عارضه')} — ${rpEsc(Object.entries(it.p).slice(0,5).map(([k,v])=>k+': '+v).join(' | '))}</div>`).join('');
 $('rpChartDetail').innerHTML=`<b>جزئیات دسته: ${rpEsc(g.label)}</b><div>تعداد: ${g.count}</div>${list}${g.items.length>30?'<div>۳۰ مورد نخست نمایش داده شده است.</div>':''}`;
 $('rpChartDetail').style.display='block';
 try{const first=g.items[0]&&g.items[0].f;if(first&&first.geometry){const cc=turf.centerOfMass(first).geometry.coordinates;L.popup({maxWidth:300}).setLatLng([cc[1],cc[0]]).setContent(`<div dir="rtl"><b>گروه: ${rpEsc(g.label)}</b><div>تعداد: ${g.count}</div><div>برای مشاهده جزئیات، ردیف جدول را انتخاب کنید.</div></div>`).openOn(map)}}catch(e){}
}
function rpChartClick(e){
 const d=RP.chart;if(!d)return;const r=e.currentTarget.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;let hit=null;
 for(const g of RP.chartGeom){if(g.kind==='rect'&&x>=g.x&&x<=g.x+g.w&&y>=g.y&&y<=g.y+g.h)hit=g.i;
  else if(g.kind==='point'&&Math.hypot(x-g.x,y-g.y)<=g.r+5)hit=g.i;
  else if(g.kind==='arc'){const dx=x-g.cx,dy=y-g.cy,rr=Math.hypot(dx,dy);let aa=Math.atan2(dy,dx);if(aa<-Math.PI/2)aa+=Math.PI*2;if(rr<=g.r2&&rr>=g.r1&&aa>=g.a&&aa<=g.a2)hit=g.i}}
 if(hit!==null)rpSelectGroup(hit);
}
function rpChartPng(){if(!RP.chart)return '';const cv=document.createElement('canvas');rpPaintChart(cv,780,400);return cv.toDataURL('image/png')}

function rpDefinitions(){try{return JSON.parse(localStorage.getItem('geonegar_report_tables')||'[]')}catch(e){return[]}}
function rpRefreshDefinitions(){
 const defs=rpDefinitions();$('rpDefs').innerHTML='<option value="">تعریف‌های ذخیره‌شده</option>'+defs.map((d,i)=>`<option value="${i}">${rpEsc(d.name)}</option>`).join('');
}
function rpSaveDefinition(){
 const name=$('rpDefName').value.trim();if(!name)return toast('نامی برای تعریف جدول وارد کنید');
 const l=rpLayer();if(!l)return toast('لایه جدول انتخاب نشده است');
 const defs=rpDefinitions();defs.push({name,layerId:l.id,layerName:l.name,columns:RP.columns.map(c=>({...c})),rowPopup:$('rpRowPopup').checked,t:Date.now()});
 try{localStorage.setItem('geonegar_report_tables',JSON.stringify(defs));rpRefreshDefinitions();$('rpDefName').value='';toast('تعریف جدول ذخیره شد')}catch(e){toast('ذخیره تعریف جدول ممکن نشد؛ فضای مرورگر کافی نیست')}
}
function rpLoadDefinition(){
 const i=+$('rpDefs').value,d=rpDefinitions()[i];if(!d)return toast('یک تعریف جدول انتخاب کنید');
 const l=layers.find(x=>String(x.id)===String(d.layerId))||layers.find(x=>x.name===d.layerName);
 if(l)$('rpTableLayer').value=String(l.id);
 RP.columns=(d.columns||[]).map(c=>({...c}));$('rpRowPopup').checked=d.rowPopup!==false;
 rpBuildRows();rpRenderColumns();rpRenderTable();toast('تعریف جدول بارگذاری شد');
}
function rpDeleteDefinition(){
 const i=+$('rpDefs').value;if(!$('rpDefs').value)return toast('یک تعریف جدول انتخاب کنید');
 const defs=rpDefinitions();defs.splice(i,1);localStorage.setItem('geonegar_report_tables',JSON.stringify(defs));rpRefreshDefinitions();toast('تعریف جدول حذف شد');
}
function rpXml(s){return String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;')}
async function rpExportExcel(){
 if(!window.JSZip)return toast('کتابخانه ZIP در دسترس نیست؛ فایل‌های lib را بررسی کنید');
 const rows=rpFilteredRows(),cols=RP.columns;
 if(!cols.length)return toast('جدولی برای خروجی وجود ندارد');
 const chart=rpChartPng(),hasChart=!!chart;
 const esc=rpXml;
 const colName=n=>{let s='';while(n){let r=(n-1)%26;s=String.fromCharCode(65+r)+s;n=Math.floor((n-1)/26)}return s};
 const clean=v=>typeof v==='number'?(Number.isFinite(v)?v:''):v===null||v===undefined?'':String(v);
 const cell=(v,ref,style=1)=>{v=clean(v);if(typeof v==='number')return `<c r="${ref}" s="${style}"><v>${v}</v></c>`;return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`};
 const makeRows=(data,offset=0,header=true)=>data.map((row,ri)=>`<row r="${ri+offset+1}"${ri===0&&header?' ht="26" customHeight="1"':''}>${row.map((v,ci)=>cell(v,colName(ci+1)+(ri+offset+1),ri===0&&header?2:1)).join('')}</row>`).join('');
 const numericTotals=cols.map(c=>{const vs=rows.map(r=>rpNum(r[c.name])).filter(v=>v!==null);return vs.length?vs.reduce((a,b)=>a+b,0):''});
 const tableData=[cols.map(c=>c.name),...rows.map(r=>cols.map(c=>r[c.name]??''))];
 const totalRow=cols.map((c,i)=>i===0?'مجموع':numericTotals[i]);
 const tableStart=hasChart?20:1;
 const tableXml=makeRows(tableData,tableStart-1)+`<row r="${tableStart+tableData.length}" ht="24" customHeight="1">${totalRow.map((v,i)=>cell(v,colName(i+1)+(tableStart+tableData.length),3)).join('')}</row>`;
 const ct=RP.chart&&RP.chartTable,summaryRows=ct?[ct.head,...ct.body,ct.totals]:[['بدون نمودار']];
 const summaryXml=makeRows(summaryRows,0,true);
 const z=new JSZip();
 z.file('[Content_Types].xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${hasChart?'<Default Extension="png" ContentType="image/png"/>':''}<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hasChart?'<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>':''}</Types>`);
 z.folder('_rels').file('.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
 z.folder('xl').file('workbook.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets><sheet name="گزارش و نمودار" sheetId="1" r:id="rId1"/><sheet name="داده نمودار" sheetId="2" r:id="rId2"/></sheets></workbook>');
 z.folder('xl').folder('_rels').file('workbook.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
 z.folder('xl').file('styles.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Tahoma"/></font><font><b/><sz val="11"/><name val="Tahoma"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8F1EE"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDDEBDD"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"><alignment horizontal="right" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="1" borderId="0" xfId="0"><alignment horizontal="right" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0"><alignment horizontal="right" vertical="center" wrapText="1"/></xf></cellXfs></styleSheet>');
 const sheet1=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="20"/><sheetData>${tableXml}</sheetData><autoFilter ref="A${tableStart}:${colName(cols.length)}${tableStart+tableData.length-1}"/>${hasChart?'<drawing r:id="rId1"/>':''}</worksheet>`;
 z.folder('xl').folder('worksheets').file('sheet1.xml',sheet1);
 z.folder('xl').folder('worksheets').file('sheet2.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="22"/><sheetData>${summaryXml}</sheetData><autoFilter ref="A1:${colName(summaryRows[0].length)}${Math.max(1,summaryRows.length-1)}"/></worksheet>`);
 if(hasChart){
  const b64=chart.split(',')[1],bin=atob(b64),bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  z.folder('xl').folder('media').file('report-chart.png',bytes);
  z.folder('xl').folder('worksheets').folder('_rels').file('sheet1.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/></Relationships>');
  z.folder('xl').folder('drawings').file('drawing1.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>11</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>17</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="نمودار گزارش"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="9144000" cy="5143500"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:twoCellAnchor></xdr:wsDr>');
  z.folder('xl').folder('drawings').folder('_rels').file('drawing1.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/report-chart.png"/></Relationships>');
 }
 try{const blob=await z.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});rpDownload(blob,'geonegar-report.xlsx');toast(hasChart?'فایل Excel همراه نمودار و جداول ساخته شد':'فایل Excel همراه جداول ساخته شد')}catch(e){toast('ساخت Excel ناموفق بود: '+e.message,6000)}
}
function rpDownload(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),30000)}
function rpExportPdf(){
 const rows=rpFilteredRows(),cols=RP.columns;if(!cols.length)return toast('جدولی برای خروجی وجود ندارد');
 const chartImg=rpChartPng();
 const html=`<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><title>گزارش ژئونگار</title><style>@page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{font-family:Tahoma,Arial,sans-serif;color:#17261f;font-size:10pt}h1{font-size:16pt}h2{font-size:12pt;margin-top:18px}.meta{font-size:9pt;color:#555;margin:8px 0}img{max-width:100%;max-height:90mm;display:block;margin:8px auto}table{width:100%;border-collapse:collapse;font-size:8pt;page-break-inside:auto}tr{page-break-inside:avoid}th,td{border:1px solid #999;padding:5px;text-align:right;overflow-wrap:anywhere}th{background:#e8f1ee}thead{display:table-header-group}@media print{body{print-color-adjust:exact;-webkit-print-color-adjust:exact}}</style><h1>گزارش سامانه ژئونگار</h1><div class="meta">تاریخ تهیه: ${new Date().toLocaleString('fa-IR')} — تعداد ردیف: ${rows.length.toLocaleString('fa-IR')}</div>${RP.chart?`<h2>${rpEsc($('rpChartTitle').textContent)}</h2><img src="${chartImg}">${RP.chartTable?`<h2>جدول داده‌های نمودار (${RP.chartTable.body.length} سطر × ${RP.chartTable.head.length} ستون)</h2><table><thead><tr>${RP.chartTable.head.map(h=>`<th>${rpEsc(h)}</th>`).join('')}</tr></thead><tbody>${RP.chartTable.body.map(r=>`<tr>${r.map(v=>`<td>${rpEsc(typeof v==='number'?rpF(v):v)}</td>`).join('')}</tr>`).join('')}</tbody><tfoot><tr>${RP.chartTable.totals.map(v=>`<th>${rpEsc(typeof v==='number'?rpF(v):v)}</th>`).join('')}</tr></tfoot></table>`:''}`:''}<h2>جدول اطلاعات (${rows.length} ردیف × ${cols.length} ستون)</h2><table><thead><tr>${cols.map(c=>`<th>${rpEsc(c.name)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${cols.map(c=>`<td>${rpEsc(r[c.name]??'')}</td>`).join('')}</tr>`).join('')}</tbody><tfoot><tr>${cols.map((c,i)=>{const sm=rpColSum(rows,c.name);return `<th>${i===0&&sm===null?'مجموع':sm!==null?(i===0?'مجموع: ':'')+rpF(sm):''}</th>`}).join('')}</tr></tfoot></table><script>window.onload=()=>setTimeout(()=>window.print(),300)<\/script></html>`;
 const w=window.open('','_blank');if(!w)return toast('مرورگر اجازه بازشدن پنجره چاپ را نداد؛ Pop-up را فعال کنید');w.document.open();w.document.write(html);w.document.close();
}
