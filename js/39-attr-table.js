/* ---------- Attribute table: a separate page listing every column of a layer ---------- */
const AT={L:null,cols:[],idx:[],sort:null,q:'',qc:-1,pg:0,PS:100};
function atCols(L_){const names=[],seen=new Set();for(const f of L_.geo.features){const p=f&&f.properties;if(!p)continue;for(const k in p)if(!seen.has(k)){seen.add(k);names.push(k)}}return names}
function atCell(v){
 if(v==null)return'';
 if(typeof v==='object')return JSON.stringify(v);
 if(isImg(v)||(typeof v==='string'&&DATA_IMG.test(v)))return'🖼 تصویر';
 const s=String(v);return s.length>300?s.slice(0,300)+'…':s}
function atView(){
 const F=AT.L.geo.features,q=AT.q.trim().toLowerCase();let idx=[];
 for(let i=0;i<F.length;i++){
  if(!q){idx.push(i);continue}
  const p=(F[i]&&F[i].properties)||{};
  for(const k of (AT.qc>=0&&AT.cols[AT.qc]!==undefined?[AT.cols[AT.qc]]:AT.cols)){const v=p[k];if(v!=null&&!isImg(v)&&String(v).toLowerCase().includes(q)){idx.push(i);break}}}
 if(AT.sort){
  const k=AT.cols[AT.sort.c],d=AT.sort.d,get=i=>{const p=F[i]&&F[i].properties;return p?p[k]:null};
  idx.sort((a,b)=>{
   const x=get(a),y=get(b),ex=x==null||x==='',ey=y==null||y==='';
   if(ex||ey)return ex&&ey?0:ex?1:-1;
   return d*(isNum(x)&&isNum(y)?numOf(x)-numOf(y):String(x).localeCompare(String(y),'fa'))})}
 AT.idx=idx}
function atRender(){
 const F=AT.L.geo.features,n=AT.idx.length,pages=Math.max(1,Math.ceil(n/AT.PS));
 AT.pg=Math.min(Math.max(0,AT.pg),pages-1);
 const from=AT.pg*AT.PS,part=AT.idx.slice(from,from+AT.PS);
 let h='<table><thead><tr><th class="n">#</th><th class="n"></th>';
 AT.cols.forEach((c,j)=>{h+=`<th data-c="${j}">${esc(c)}${AT.sort&&AT.sort.c===j?(AT.sort.d>0?' ▲':' ▼'):''}</th>`});
 h+='</tr></thead><tbody>';
 part.forEach(i=>{
  const p=(F[i]&&F[i].properties)||{};
  h+=`<tr><td class="n">${i+1}</td><td class="n"><button type="button" class="zb" data-z="${i}" aria-label="زوم">🔍</button></td>`;
  AT.cols.forEach(c=>{const s=atCell(p[c]);h+=`<td title="${esc(s)}">${esc(s)}</td>`});
  h+='</tr>'});
 h+='</tbody></table>';
 if(!AT.cols.length)h='<div style="padding:14px;font-size:13px">این لایه ستونی (ویژگی) ندارد.</div>';
 else if(!n)h+='<div style="padding:14px;font-size:13px">ردیفی با این جستجو پیدا نشد.</div>';
 $('atW').innerHTML=h;
 $('atInfo').textContent=(AT.q.trim()?n+' از '+F.length:F.length)+' عارضه | '+AT.cols.length+' ستون';
 $('atPn').textContent='صفحه '+(AT.pg+1)+' از '+pages;
 $('atPrev').disabled=AT.pg<=0;$('atNext').disabled=AT.pg>=pages-1;
 $('atPg').style.display=pages>1?'':'none'}
function atOpen(L_,from){
 AT.L=L_;AT.cols=atCols(L_);AT.q='';AT.qc=-1;AT.pg=0;AT.sort=null;$('atQ').value='';
 $('atAct').hidden=!L_.onCommit;
 $('atQc').innerHTML='<option value="-1">همه‌ی ستون‌ها</option>'+AT.cols.map((c,j)=>`<option value="${j}">${esc(c)}</option>`).join('');
 const tt=$('sTbl').querySelector('.shd .ttl');if(tt)tt.textContent=(L_.preview?'پیش‌نمایش خروجی (هنوز در لایه‌ها نیست) — ':'جدول مشخصات — ')+L_.name;
 atView();atRender();
 if(!$('sTbl').classList.contains('show'))openSheet('sTbl',from||'sLayers');else sheetPeek('sTbl',false);
 $('atW').scrollTop=0}
function atZoom(i){
 const f=AT.L&&AT.L.geo.features[i];
 if(!f||!f.geometry)return toast('این عارضه هندسه ندارد');
 let b=null;try{b=L.geoJSON(f).getBounds()}catch(e){}
 if(!b||!b.isValid())return toast('زوم روی این عارضه ممکن نشد');
 sheetPeek('sTbl',true);                              /* table slides down to a thin strip; tap/pull it up to bring the table back */
 toast('برای برگشت به جدول، نوار پایین صفحه را لمس کنید یا بالا بکشید',4000);
 if(AT.L.lyr&&!map.hasLayer(AT.L.lyr))AT.L.lyr.addTo(map);
 map.invalidateSize();
 try{map.fitBounds(b,{padding:[40,40],maxZoom:19})}catch(e){}
 pulse(f,{color:'#ffb300'})}
$('atW').onclick=e=>{
 const z=e.target.closest('[data-z]');if(z)return atZoom(+z.dataset.z);
 const th=e.target.closest('th[data-c]');if(!th)return;
 const c=+th.dataset.c;
 AT.sort=AT.sort&&AT.sort.c===c?(AT.sort.d>0?{c,d:-1}:null):{c,d:1};
 AT.pg=0;atView();atRender()};
let _atT=0;
$('atQc').onchange=()=>{AT.qc=+$('atQc').value;AT.pg=0;atView();atRender()};
$('atQ').oninput=()=>{clearTimeout(_atT);_atT=setTimeout(()=>{AT.q=$('atQ').value;AT.pg=0;atView();atRender()},250)};
$('atPrev').onclick=()=>{AT.pg--;atRender();$('atW').scrollTop=0};
$('atNext').onclick=()=>{AT.pg++;atRender();$('atW').scrollTop=0};
$('atAdd').onclick=()=>{const L_=AT.L;if(L_&&L_.onCommit)L_.onCommit()};
$('atRej').onclick=()=>{const L_=AT.L;if(L_&&L_.onReject)L_.onReject()};
