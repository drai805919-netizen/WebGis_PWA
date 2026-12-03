/* ---------- Symbology: color a layer by the unique values of one attribute column ---------- */
const SYM_PAL=['#e6194b','#3cb44b','#4363d8','#f58231','#911eb4','#46f0f0','#f032e6','#bcf60c','#008080','#9a6324','#800000','#000075','#808000','#ffd8b1','#aaffc3'];
function hslHex(h,s,l){s/=100;l/=100;const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)));return '#'+[f(0),f(8),f(4)].map(x=>Math.round(x*255).toString(16).padStart(2,'0')).join('')}
const symPal=i=>i<SYM_PAL.length?SYM_PAL[i]:hslHex((i*137.508)%360,68,48);
function symKey(v){return v===null||v===undefined||String(v).trim()===''?'(خالی)':String(v).trim()}
function symColor(L_,f){const s=L_.sym;if(!s||!s.field)return null;return s.map[symKey(f.properties&&f.properties[s.field])]||'#9e9e9e'}
function symHidden(L_,f){const s=L_.sym;return !!(s&&s.field&&s.hide&&s.hide[symKey(f.properties&&f.properties[s.field])])}
function cleanSym(x){
 if(!x||typeof x.field!=='string'||!x.map||typeof x.map!=='object')return null;
 const map={},hide={};
 for(const k in x.map)if(/^#[0-9a-f]{6}$/i.test(x.map[k]))map[k]=x.map[k];
 for(const k in(x.hide||{}))if(x.hide[k])hide[k]=true;
 return{field:x.field,map,hide}}
function symSort(keys){
 const num=keys.filter(k=>k!=='(خالی)');
 const allNum=num.length>0&&num.every(k=>isFinite(parseFloat(String(k).replace(',','.')))&&/^[-+]?[\d.,٫]+$/.test(k));
 const cmp=allNum?(a,b)=>parseFloat(String(a).replace(',','.'))-parseFloat(String(b).replace(',','.')):(a,b)=>String(a).localeCompare(String(b),'fa',{numeric:true});
 const out=num.slice().sort(cmp);if(keys.includes('(خالی)'))out.push('(خالی)');return out}
/* counts of unique values in a column; null when there are more than 100 (not a good column for symbology) */
function symCounts(L_,field){
 const m=new Map();
 for(const f of L_.geo.features){const k=symKey(f.properties&&f.properties[field]);m.set(k,(m.get(k)||0)+1);if(m.size>100)return null}
 return m}
function symFields(L_){
 const k=new Set(),fs=L_.geo.features,n=Math.min(fs.length,5000);
 for(let i=0;i<n;i++){const p=fs[i]&&fs[i].properties;if(!p)continue;for(const x in p)if(!k.has(x)&&!UKEYS.includes(x)&&!isImg(p[x])&&(p[x]===null||typeof p[x]!=='object'))k.add(x)}
 return[...k]}
function symBuild(L_,field){
 const counts=symCounts(L_,field);if(!counts)return null;
 const old=(L_.sym&&L_.sym.field===field)?L_.sym:null,keys=symSort([...counts.keys()]),map={},hide={};
 keys.forEach((k,i)=>{map[k]=(old&&old.map[k])||symPal(i);if(old&&old.hide&&old.hide[k])hide[k]=true});
 return{field,map,hide}}
function vcount(geo){let n=0;const w=x=>{if(typeof x[0]==='number')n++;else for(const y of x)w(y)};
 (geo.features||[]).forEach(f=>{if(f&&f.geometry&&f.geometry.coordinates)w(f.geometry.coordinates)});return n}
function restyle(L_){L_.lyr.clearLayers();L_.lyr.addData(L_.geo);if(L_.labL)L_.labL.invalidate();saveL(L_)}
let symT=0;const restyleSoon=L_=>{clearTimeout(symT);symT=setTimeout(()=>restyle(L_),150)};
function symPanel(L_,box){
 box.innerHTML='';
 const fields=symFields(L_);
 if(!fields.length){box.textContent='این لایه ستون مشخصاتی ندارد.';return}
 const s=L_.sym,top=document.createElement('div');top.className='row';
 const lab=document.createElement('label');lab.style.fontSize='13px';lab.textContent='ستون: ';
 const sel=document.createElement('select');fields.forEach((x,i)=>{const o=document.createElement('option');o.value=i;o.textContent=x;if(s&&s.field===x)o.selected=true;sel.appendChild(o)});lab.appendChild(sel);top.appendChild(lab);
 const mk=(t,c,fn)=>{const b=document.createElement('button');b.type='button';b.className='btn '+c;b.style.fontSize='12px';b.textContent=t;b.onclick=fn;top.appendChild(b);return b};
 mk('اعمال رنگ‌بندی','g',()=>{
  const ns=symBuild(L_,fields[+sel.value]);
  if(!ns)return toast('این ستون بیش از ۱۰۰ مقدار متفاوت دارد؛ ستون دیگری (مثل سایز، نوع، جنس) را انتخاب کنید. اگر سایز یا نوع داخل متن نام نوشته شده، با دکمه‌ی «تفکیک ... به ستون‌ها» یا با «🏷 لیبل ← عبارت محاسباتی ← ایجاد ستون دائمی» آن را جدا کنید',9000);
  L_.sym=ns;restyle(L_);symPanel(L_,box);symTitle(L_)});
 if(s)mk('حذف رنگ‌بندی','r',()=>{L_.sym=null;restyle(L_);box.hidden=true;symTitle(L_)});
 box.appendChild(top);
 {const kr=kvRow(L_,()=>symPanel(L_,box));if(kr)box.appendChild(kr)}
 if(!s)return;
 const counts=symCounts(L_,s.field),list=document.createElement('div');
 if(!counts){box.appendChild(list);list.textContent='مقادیر ستون بیش از ۱۰۰ مورد است.';return}
 const keys=symSort([...new Set([...counts.keys(),...Object.keys(s.map)])]);
 const all=document.createElement('div');all.className='row';
 const nSel=keys.filter(k=>!(s.hide&&s.hide[k])).length,cap=document.createElement('span');cap.style.cssText='font-size:12px;color:var(--mt);flex:1;min-width:90px';cap.textContent='انتخاب‌شده: '+nSel+' از '+keys.length;
 const bOn=document.createElement('button');bOn.type='button';bOn.className='btn g';bOn.style.fontSize='12px';bOn.textContent='✔ انتخاب همه';
 const bOff=document.createElement('button');bOff.type='button';bOff.className='btn g';bOff.style.fontSize='12px';bOff.textContent='✖ عدم انتخاب همه';
 bOn.onclick=()=>{s.hide={};restyle(L_);symPanel(L_,box)};
 bOff.onclick=()=>{s.hide={};keys.forEach(k=>{s.hide[k]=true});restyle(L_);symPanel(L_,box)};
 all.append(cap,bOn,bOff);box.appendChild(all);
 keys.forEach(k=>{
  const r=document.createElement('label');r.className='sr';
  const cb=document.createElement('input');cb.type='checkbox';cb.checked=!(s.hide&&s.hide[k]);
  const co=document.createElement('input');co.type='color';co.value=s.map[k]||'#9e9e9e';
  const nm=document.createElement('span');nm.className='sv';nm.textContent=k;
  const cn=document.createElement('span');cn.className='sc';cn.textContent=String(counts.get(k)||0);
  cb.onchange=()=>{s.hide=s.hide||{};if(cb.checked)delete s.hide[k];else s.hide[k]=true;restyleSoon(L_);cap.textContent='انتخاب‌شده: '+keys.filter(x=>!s.hide[x]).length+' از '+keys.length};
  co.onchange=()=>{s.map[k]=co.value;restyleSoon(L_)};
  r.append(cb,co,nm,cn);list.appendChild(r)});
 box.appendChild(list)}
function symTitle(L_){const el=document.getElementById('symt-'+L_.id);if(el)el.textContent=L_.sym?'رنگ‌بندی بر اساس ستون «'+L_.sym.field+'»':''}
