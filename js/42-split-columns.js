/* ---------- تفکیک ستون: یک ستون (مثلاً «ایستگاه_۱۲_شیر_۱۰۰») با جداکننده به چند ستون جدید شکسته می‌شود ---------- */
/*PURE-BEGIN*/
const SPL_DELIMS=[
 ['tab','Tab (تب)','\t'],['semi','؛ سمی‌کالن  ;',';'],['comma','ویرگول انگلیسی  ,',','],['fcomma','ویرگول فارسی  ،','،'],
 ['pipe','خط عمودی  |','|'],['dash','خط تیره  -','-'],['under','زیرخط  _','_'],['slash','اسلش  /','/'],['space','فاصله (بین کلمات)',' '],
 ['custom','سفارشی (کاراکتر دلخواه؛ هر کاراکتر یک جداکننده)','']];
const splEsc=s=>s.replace(/[.*+?^${}()|[\]\\\-\/]/g,'\\$&');
/* o: {delim:string (هر کاراکتر = یک جداکننده)، collapse:بله/خیر، trim:بله/خیر، max:حداکثر بخش (0 = نامحدود)} */
function splitCol(v,o){
 if(v===null||v===undefined)return[];
 const s=String(v);if(!o.delim)return[s];
 const re=new RegExp('['+[...o.delim].map(splEsc).join('')+']'+(o.collapse?'+':''),'g');
 const parts=[];let last=0,m;
 while((m=re.exec(s))){
  if(o.max>0&&parts.length>=o.max-1)break;      /* بخش آخر، باقی‌مانده‌ی متن را نگه می‌دارد */
  parts.push(s.slice(last,m.index));last=m.index+m[0].length}
 parts.push(s.slice(last));
 return o.trim?parts.map(x=>x.trim()):parts}
/*PURE-END*/
let splModal=null;
function splitHide(fromBack){if(!splModal)return;splModal.remove();splModal=null;if(!fromBack)hsPop('spl')}
function splitOpen(L_){
 const fields=symFields(L_);
 if(!fields.length)return toast('این لایه ستونی برای تفکیک ندارد');
 splitHide();
 const bg=document.createElement('div');bg.className='spl-bg';bg.dir='rtl';
 bg.innerHTML=`<div class="spl-bx"><b>✂ تفکیک ستون — ${esc(L_.name)}</b>
 <label>ستون مورد نظر<select id="spCol">${fields.map(f=>`<option>${esc(f)}</option>`).join('')}</select></label>
 <label>جداکننده<select id="spDel">${SPL_DELIMS.map(d=>`<option value="${d[0]}">${d[1]}</option>`).join('')}</select></label>
 <label id="spCuL" hidden>کاراکتر(ها)ی جداکننده<input id="spCu" type="text" dir="ltr" placeholder="مثلاً  - _"></label>
 <div class="spl-r"><label><input type="checkbox" id="spCo" checked> چند جداکننده‌ی پشت‌سرهم یکی حساب شود</label>
 <label><input type="checkbox" id="spTr" checked> فاصله‌ی ابتدا و انتهای هر بخش حذف شود</label>
 <label><input type="checkbox" id="spNum"> بخش‌های عددی به‌صورت عدد ذخیره شوند</label>
 <label><input type="checkbox" id="spKeep" checked> ستون اصلی حفظ شود</label></div>
 <label>حداکثر تعداد بخش (۰ = خودکار)<input id="spMax" type="number" min="0" max="20" value="0" inputmode="numeric"></label>
 <div class="spl-t">نام ستون‌های جدید (قابل ویرایش)</div><div id="spNames" class="spl-names"></div>
 <div class="spl-t">پیش‌نمایش (۵ ردیف اول)</div><div class="tw"><table id="spPrev" class="spl-prev"></table></div>
 <div class="spl-info" id="spInfo"></div>
 <div class="row"><button class="btn" id="spGo" type="button">اجرای تفکیک</button><button class="btn g" id="spNo" type="button">بستن</button></div></div>`;
 document.body.appendChild(bg);splModal=bg;hsPush('spl');
 const q=id=>bg.querySelector('#'+id),fs=L_.geo.features;
 const opts=()=>{const k=q('spDel').value,d=SPL_DELIMS.find(x=>x[0]===k);
  return{delim:k==='custom'?q('spCu').value:d[2],collapse:q('spCo').checked,trim:q('spTr').checked,max:Math.max(0,Math.min(20,parseInt(q('spMax').value)||0))}};
 const names=[];
 const refresh=(keepNames)=>{
  q('spCuL').hidden=q('spDel').value!=='custom';
  const col=q('spCol').value,o=opts();let mx=0;
  const lim=Math.min(fs.length,5000);
  for(let i=0;i<lim;i++){const p=fs[i].properties;if(p&&p[col]!=null&&p[col]!=='')mx=Math.max(mx,splitCol(p[col],o).length)}
  mx=Math.min(mx,o.max||20);
  const nm=q('spNames');
  if(!keepNames||names.length!==mx){names.length=0;for(let i=0;i<mx;i++)names.push(col+'_'+(i+1));
   nm.innerHTML=names.map((n,i)=>`<input type="text" data-i="${i}" value="${esc(n)}">`).join('');
   nm.oninput=e=>{const t=e.target;if(t.dataset.i!=null)names[+t.dataset.i]=t.value}}
  const pv=q('spPrev');let h='<tr><th>مقدار اصلی</th>'+names.map((n,i)=>`<th>بخش ${i+1}</th>`).join('')+'</tr>';
  let shown=0;for(let i=0;i<fs.length&&shown<5;i++){const p=fs[i].properties;if(!p||p[col]==null||p[col]==='')continue;shown++;
   const ps=splitCol(p[col],o);h+='<tr><td>'+esc(p[col])+'</td>'+names.map((n,j)=>'<td>'+esc(ps[j]==null?'':ps[j])+'</td>').join('')+'</tr>'}
  pv.innerHTML=h;
  q('spInfo').textContent=mx?`${mx} ستون جدید ساخته می‌شود.`+(mx===1&&o.delim?' (جداکننده‌ای در مقدارها پیدا نشد؛ جداکننده را بررسی کنید.)':''):'ستونی ساخته نمی‌شود (ستون خالی است).'};
 ['spCol','spDel','spCu','spCo','spTr','spMax'].forEach(id=>q(id).oninput=()=>refresh(false));
 q('spNo').onclick=()=>splitHide();bg.onclick=e=>{if(e.target===bg)splitHide()};
 q('spGo').onclick=async()=>{
  const col=q('spCol').value,o=opts(),nn=names.map(x=>x.trim());
  if(!nn.length)return toast('ستونی برای ساخت وجود ندارد');
  if(nn.some(x=>!x))return toast('نام همه‌ی ستون‌های جدید را وارد کنید');
  if(new Set(nn).size!==nn.length)return toast('نام ستون‌های جدید نباید تکراری باشد');
  if(nn.some(x=>UKEYS.includes(x)))return toast('یکی از نام‌ها برای فیلدهای ثبت موقعیت کاربر رزرو است');
  const exist=new Set();fs.forEach(f=>{if(f.properties)Object.keys(f.properties).forEach(k=>exist.add(k))});
  const clash=nn.filter(x=>exist.has(x));
  let msg=`ستون «${col}» در لایه‌ی «${L_.name}» با جداکننده‌ی انتخابی به ${nn.length} ستون جدید (${nn.join('، ')}) تفکیک شود؟ این کار روی ${fs.length} عارضه اعمال می‌شود.`;
  if(clash.length)msg+=` توجه: ستون‌های موجود با نام ${clash.join('، ')} جایگزین می‌شوند.`;
  if(!q('spKeep').checked)msg+=' ستون اصلی حذف می‌شود.';
  if(!await dlg(msg))return;
  let n=0;
  fs.forEach(f=>{const p=f.properties=f.properties||{};if(p[col]==null)return;
   const ps=splitCol(p[col],o);
   nn.forEach((k,i)=>{let v=ps[i]==null?'':ps[i];if(q('spNum').checked&&v!==''&&/^[+-]?\d+(\.\d+)?$/.test(v.trim()))v=Number(v);p[k]=v});
   if(!q('spKeep').checked&&!nn.includes(col))delete p[col];n++});
  saveL(L_);if(L_.lyr)rebuild(L_);renderList();splitHide();
  toast(`${nn.length} ستون جدید روی ${n} عارضه ساخته شد`,5000)};
 refresh(false)}

/* ---------- حذف ستون: ستون‌های انتخاب‌شده از همه‌ی عوارض لایه حذف می‌شوند ---------- */
function colsDeleteOpen(L_){
 const fields=symFields(L_);
 if(!fields.length)return toast('این لایه ستونی برای حذف ندارد');
 splitHide();
 const fs=L_.geo.features,cnt={};
 fields.forEach(k=>{cnt[k]=0});
 fs.forEach(f=>{const p=f.properties;if(p)fields.forEach(k=>{if(p[k]!=null&&p[k]!=='')cnt[k]++})});
 const bg=document.createElement('div');bg.className='spl-bg';bg.dir='rtl';
 bg.innerHTML=`<div class="spl-bx"><b>🗑 حذف ستون — ${esc(L_.name)}</b>
 <div class="spl-info">ستون‌هایی را که می‌خواهید حذف شوند تیک بزنید. عدد کنار هر ستون، تعداد عوارضی است که در آن ستون مقدار دارند.</div>
 <div class="spl-r">${fields.map((k,i)=>`<label><input type="checkbox" data-k="${i}"> <span>${esc(k)}</span> <small>(${cnt[k]} مقدار)</small></label>`).join('')}</div>
 <div class="row"><button class="btn r" id="cdGo" type="button">حذف ستون‌های انتخاب‌شده</button><button class="btn g" id="cdNo" type="button">بستن</button></div></div>`;
 document.body.appendChild(bg);splModal=bg;hsPush('spl');
 bg.querySelector('#cdNo').onclick=()=>splitHide();bg.onclick=e=>{if(e.target===bg)splitHide()};
 bg.querySelector('#cdGo').onclick=async()=>{
  const sel=[...bg.querySelectorAll('input[type=checkbox]:checked')].map(c=>fields[+c.dataset.k]);
  if(!sel.length)return toast('ابتدا ستونی را انتخاب کنید');
  if(sel.length===fields.length&&!await dlg('همه‌ی ستون‌های لایه‌ی «'+L_.name+'» حذف می‌شود و عوارض بدون مشخصات می‌مانند. ادامه می‌دهید؟'))return;
  if(!await dlg(`ستون ${sel.map(x=>'«'+x+'»').join('، ')} از ${fs.length} عارضه‌ی لایه‌ی «${L_.name}» حذف شود؟ این کار قابل بازگشت نیست (در صورت نیاز ابتدا پشتیبان بگیرید).`))return;
  fs.forEach(f=>{const p=f.properties;if(p)sel.forEach(k=>{delete p[k]})});
  if(L_.sym&&sel.includes(L_.sym.field))L_.sym=null;
  if(L_.lab&&L_.lab.on&&sel.includes(L_.lab.field)){L_.lab.on=false}
  saveL(L_);if(L_.lyr)rebuild(L_);renderList();splitHide();
  toast(sel.length+' ستون حذف شد',4000)}}
