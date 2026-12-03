/* ---------- Search & Scan ---------- */
const lsGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}},lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
function norm(v){return String(v).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/ي/g,'ی').replace(/ك/g,'ک').toLowerCase().trim()}
const activeLayers=()=>layers.filter(l=>l.on);
function selLayers(){const v=$('sLay').value;return v?activeLayers().filter(l=>String(l.id)===v):activeLayers()}
function refreshCols(){
 const lay=$('sLay'),al=activeLayers(),keepL=lay.value||lsGet('webgis_lay')||'';
 lay.innerHTML='<option value="">همه لایه‌های فعال ('+al.length+')</option>'+al.map(l=>`<option value="${l.id}">${esc(l.name)}</option>`).join('');
 lay.value=al.some(l=>String(l.id)===keepL)?keepL:'';
 const set=new Set();
 selLayers().forEach(L_=>L_.geo.features.slice(0,3000).forEach(f=>{const p=f.properties;if(p)for(const k in p)if(!isImg(p[k]))set.add(k)}));
 const sel=$('sCol'),keep=lsGet('webgis_col_'+lay.value)||'';
 sel.innerHTML='<option value="">همه ستون‌ها</option>'+[...set].map(k=>`<option value="${esc(k)}">${esc(k)}</option>`).join('');
 sel.value=set.has(keep)?keep:'';
 const m=lsGet('webgis_mode');if(m)$('sMode').value=m;
 $('sInfo').textContent=al.length?`جستجو در ${selLayers().length} لایه (فقط لایه‌های فعال)`:'هیچ لایه فعالی وجود ندارد'}
$('sLay').onchange=()=>{lsSet('webgis_lay',$('sLay').value);refreshCols()};
$('sCol').onchange=()=>lsSet('webgis_col_'+$('sLay').value,$('sCol').value);
$('sMode').onchange=()=>lsSet('webgis_mode',$('sMode').value);
function doSearch(q,mode,col){
 const nq=norm(q),out=[];if(!nq)return out;
 outer:for(const L_ of selLayers()){for(const f of L_.geo.features){
  const p=f.properties;if(!p)continue;
  const ks=col?(col in p?[col]:[]):Object.keys(p);let hit=null;
  for(const k of ks){const v=p[k];if(v==null||typeof v==='object'||isImg(v))continue;const nv=norm(v);
   if(mode==='e'?nv===nq:mode==='s'?nv.startsWith(nq):nv.includes(nq)){hit=k;break}}
  if(hit){out.push({L_,f,k:hit});if(out.length>=200)break outer}}}
 return out}
let lastRes=[];
function renderResults(res,note){
 lastRes=res;const el=$('sRes');el.innerHTML='';
 $('sInfo').textContent=`${res.length}${res.length>=200?'+':''} نتیجه در ${selLayers().length} لایه`+(note?' — '+note:'');
 res.forEach(r=>{const p=r.f.properties||{},t=p['نام']||p.name||p.Name||p[r.k],d=document.createElement('div');
  d.className='lay';d.style.cursor='pointer';
  d.innerHTML=`<b>${esc(t)}</b><div style="font-size:12px">${esc(r.L_.name)} | ${esc(r.k)}: ${esc(String(p[r.k]).slice(0,80))}</div>`;
  const rb=document.createElement('button');rb.className='btn g';rb.style.cssText='margin-top:4px;padding:4px 10px;font-size:12px';rb.textContent='🧭 مسیر تا اینجا';
  rb.onclick=ev=>{ev.stopPropagation();rtFromFeature('B',r.f,true)};d.appendChild(rb);
  d.onclick=()=>goF(r.L_,r.f);el.appendChild(d)})}
function goF(L_,f){
 let lyr=null;L_.lyr.eachLayer(l=>{if(l.feature===f)lyr=l});
 if(!lyr)return toast('عارضه روی نقشه پیدا نشد');
 $('sSearch').classList.remove('show');
 let c;
 if(lyr.getLatLng){c=lyr.getLatLng();map.setView(c,Math.max(map.getZoom(),18))}
 else{map.fitBounds(lyr.getBounds(),{padding:[40,40],maxZoom:19});c=lyr.getBounds().getCenter()}
 pulse(f,{color:'#e74c3c'});
 setTimeout(()=>{ensurePop(L_,lyr);lyr.openPopup()},350)}
function runSearch(){
 const q=$('sQ').value;if(!q.trim())return toast('متن جستجو را وارد کنید');
 if(!activeLayers().length)return toast('هیچ لایه فعالی وجود ندارد');
 lsSet('webgis_col_'+$('sLay').value,$('sCol').value);lsSet('webgis_mode',$('sMode').value);
 renderResults(doSearch(q,$('sMode').value,$('sCol').value))}
$('sDo').onclick=runSearch;
$('sQ').onkeydown=e=>{if(e.key==='Enter')runSearch()};
function showSearch(){sheets.forEach(x=>$(x).classList.remove('show'));setMk(false);setDraw(false);setRuler(false);setEd(false);setRt(false);setId(false);$('sSearch').classList.add('show');$('cross').style.display=''}
function showScanned(v,fmt){
 const el=$('sScanned');el.style.display='';
 el.innerHTML=`<div class="lay" style="background:#eef7f3"><b>کد اسکن‌شده${fmt?' ('+esc(fmt)+')':''}</b><div dir="ltr" style="word-break:break-all;font-size:16px;font-weight:700;margin:4px 0">${esc(v)}</div><div class="row" style="margin:0"><button class="btn g" id="scCopy">کپی</button><button class="btn g" id="scAgain">اسکن دوباره</button></div></div>`;
 $('scCopy').onclick=async()=>toast(await copyText(v)?'کد کپی شد':'کپی ممکن نشد');
 $('scAgain').onclick=()=>startScan()}
function scanSearch(v,fmt){
 showSearch();refreshCols();$('sQ').value=v;showScanned(v,fmt);
 const col=$('sCol').value;let res=doSearch(v,'e',col),note='';
 if(!res.length){res=doSearch(v,'c',col);if(res.length)note='تطابق دقیق نبود؛ جستجوی «شامل»'}
 if(!res.length&&col){res=doSearch(v,'c','');if(res.length)note='در همه ستون‌ها'}
 if(!res.length){const t=(String(v).match(/[A-Za-z0-9\u06F0-\u06F9-]{4,}/g)||[]).sort((a,b)=>b.length-a.length);
  for(const x of t){res=doSearch(x,'e','');if(res.length){note='جستجو با «'+x+'»';break}}}
 renderResults(res,note);
 if(res.length===1){toast('پیدا شد: '+(res[0].f.properties['نام']||res[0].k+' = '+res[0].f.properties[res[0].k]),3000);goF(res[0].L_,res[0].f)}
 else if(!res.length)toast('کد «'+v+'» خوانده شد، اما در لایه‌های فعال پیدا نشد (کد در کادر جستجو کپی شده است)',6000)}

/* ---------- Scanner: native BarcodeDetector + ZXing (linear + 2D) + jsQR ---------- */
const ZX_URLS=['lib/zxing.min.js','https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js'],JQ_URLS=['lib/jsQR.min.js','https://cdnjs.cloudflare.com/ajax/libs/jsQR/1.4.0/jsQR.min.js'];
async function loadAny(a,ok){let e;for(const u of a){try{await loadScript(u);if(ok())return}catch(x){e=x}}throw e||new Error('load failed')}
const NATIVE_FMT=['qr_code','code_128','code_39','code_93','ean_13','ean_8','upc_a','upc_e','itf','codabar','data_matrix','pdf417','aztec'];
const SC={ready:false,det:null,zr:null,zh:null,jq:false,stream:null,timer:null,frames:0,tick:0,cv:null,eng:''};
const _lp={};
function loadScript(u){
 if(_lp[u])return _lp[u];
 return _lp[u]=new Promise((res,rej)=>{const t=document.createElement('script');t.src=u;t.onload=res;t.onerror=()=>{delete _lp[u];t.remove();rej(new Error('load failed'))};document.head.appendChild(t)})}
function setupZX(){
 const Z=window.ZXing,B=Z.BarcodeFormat,h=new Map();
 h.set(Z.DecodeHintType.POSSIBLE_FORMATS,[B.QR_CODE,B.CODE_128,B.CODE_39,B.CODE_93,B.EAN_13,B.EAN_8,B.UPC_A,B.UPC_E,B.ITF,B.CODABAR,B.DATA_MATRIX,B.AZTEC,B.PDF_417].filter(x=>x!==undefined));
 h.set(Z.DecodeHintType.TRY_HARDER,true);
 SC.zh=h;SC.zr=new Z.MultiFormatReader()}
async function initScanner(){
 if(SC.ready)return;
 const eng=[];
 if('BarcodeDetector' in window){try{const sup=await BarcodeDetector.getSupportedFormats(),f=NATIVE_FMT.filter(x=>sup.includes(x));if(f.length){SC.det=new BarcodeDetector({formats:f});eng.push('Native')}}catch(e){}}
 try{await loadAny(ZX_URLS,()=>window.ZXing);setupZX();eng.push('ZXing')}catch(e){}
 try{await loadAny(JQ_URLS,()=>window.jsQR);SC.jq=true;eng.push('jsQR')}catch(e){}
 if(!eng.length)throw new Error('موتور اسکن بارگذاری نشد؛ بار اول اینترنت لازم است (بعد از آن آفلاین هم کار می‌کند)');
 SC.eng=eng.join('+');SC.ready=true}
function zxRead(d,w,h){
 const Z=window.ZXing,n=w*h,lum=new Uint8ClampedArray(n);
 for(let i=0,j=0;i<n;i++,j+=4)lum[i]=(d[j]*306+d[j+1]*601+d[j+2]*117)>>10;
 const src=new Z.RGBLuminanceSource(lum,w,h),Bin=SC.tick%2?Z.GlobalHistogramBinarizer:Z.HybridBinarizer;
 try{const r=SC.zr.decode(new Z.BinaryBitmap(new Bin(src)),SC.zh);return{text:r.getText(),fmt:Z.BarcodeFormat[r.getBarcodeFormat()]}}catch(e){return null}}
async function readAny(src,w,h,max){
 SC.tick++;max=max||960;
 if(SC.det){try{const r=await SC.det.detect(src);if(r.length&&r[0].rawValue)return{text:r[0].rawValue,fmt:String(r[0].format).toUpperCase()}}catch(e){}}
 const k=Math.min(1,max/Math.max(w,h)),cw=Math.round(w*k),ch=Math.round(h*k),c=SC.cv||(SC.cv=document.createElement('canvas'));
 c.width=cw;c.height=ch;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(src,0,0,cw,ch);
 const id=x.getImageData(0,0,cw,ch);
 if(SC.zr){const r=zxRead(id.data,cw,ch);if(r&&r.text)return r}
 if(SC.jq){const r=window.jsQR(id.data,cw,ch,{inversionAttempts:'attemptBoth'});if(r&&r.data)return{text:r.data,fmt:'QR_CODE'}}
 return null}
function stopScan(){clearTimeout(SC.timer);SC.timer=null;if(SC.stream){SC.stream.getTracks().forEach(t=>t.stop());SC.stream=null}$('scanV').srcObject=null;$('scan').style.display='none'}
function foundCode(r){stopScan();if(navigator.vibrate)navigator.vibrate(120);scanSearch(String(r.text).trim(),r.fmt)}
async function scanLoop(){
 if(!SC.stream)return;const v=$('scanV');
 if(v.readyState>=2&&v.videoWidth){
  try{const r=await readAny(v,v.videoWidth,v.videoHeight);SC.frames++;if(r&&r.text){foundCode(r);return}}catch(e){}
  $('scanSt').textContent='موتور: '+SC.eng+' | فریم‌های بررسی‌شده: '+SC.frames}
 if(SC.stream)SC.timer=setTimeout(scanLoop,100)}
async function startScan(){
 if(!window.isSecureContext||!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)return toast('دوربین فقط روی HTTPS در دسترس است',5000);
 toast('آماده‌سازی اسکنر ...',1500);
 try{await initScanner()}catch(e){return toast(e.message,7000)}
 try{SC.stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false})}
 catch(e){return toast('دسترسی به دوربین داده نشد: '+(e.name==='NotAllowedError'?'اجازه دوربین را در تنظیمات سایت فعال کنید':e.message),6000)}
 try{const tr=SC.stream.getVideoTracks()[0],cp=tr.getCapabilities?tr.getCapabilities():{};if(cp.focusMode&&cp.focusMode.includes('continuous'))await tr.applyConstraints({advanced:[{focusMode:'continuous'}]})}catch(e){}
 const v=$('scanV');v.srcObject=SC.stream;SC.frames=0;$('scanSt').textContent='موتور: '+SC.eng;$('scan').style.display='block';await v.play().catch(()=>{});
 scanLoop()}
$('scanX').onclick=stopScan;
async function decodeRegion(src,sx,sy,sw,sh,max){
 const k=Math.min(1,max/Math.max(sw,sh)),cw=Math.max(1,Math.round(sw*k)),ch=Math.max(1,Math.round(sh*k)),cv=document.createElement('canvas');
 cv.width=cw;cv.height=ch;const x=cv.getContext('2d',{willReadFrequently:true});
 x.fillStyle='#fff';x.fillRect(0,0,cw,ch);x.drawImage(src,sx,sy,sw,sh,0,0,cw,ch);
 if(SC.det){try{const r=await SC.det.detect(cv);if(r.length&&r[0].rawValue)return{text:r[0].rawValue,fmt:String(r[0].format).toUpperCase()}}catch(e){}}
 const id=x.getImageData(0,0,cw,ch);
 if(SC.zr)for(const t of [0,1]){SC.tick=t;const r=zxRead(id.data,cw,ch);if(r&&r.text)return r}
 if(SC.jq){const r=window.jsQR(id.data,cw,ch,{inversionAttempts:'attemptBoth'});if(r&&r.data)return{text:r.data,fmt:'QR_CODE'}}
 return null}
async function readPhoto(bm){
 const w=bm.width,h=bm.height,tick=()=>new Promise(r=>setTimeout(r,0));
 for(const m of [2000,1280,800]){const r=await decodeRegion(bm,0,0,w,h,m);if(r)return r;await tick()}
 for(const n of [2,3]){const tw=Math.min(w,w/n*1.4),th=Math.min(h,h/n*1.4);
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
   const sx=n>1?j*(w-tw)/(n-1):0,sy=n>1?i*(h-th)/(n-1):0;
   const r=await decodeRegion(bm,sx,sy,tw,th,1280);if(r)return r;await tick()}}
 return null}
$('scanF').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 stopScan();toast('در حال خواندن عکس ...',20000);
 try{
  await initScanner();
  let bm;try{bm=await createImageBitmap(f,{imageOrientation:'from-image'})}catch(_){bm=await createImageBitmap(f)}
  const r=await readPhoto(bm);if(bm.close)bm.close();
  if(r&&r.text)foundCode(r);else toast('بارکدی در عکس پیدا نشد؛ عکس واضح‌تر بگیرید و بارکد کل کادر را پر کند',6000)}
 catch(err){toast('خواندن عکس ممکن نشد: '+err.message,6000)}};
