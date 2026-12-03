/* ---------- Settings (user-defined options; other menus only operate) ---------- */
const SET_DEF={theme:'light',user:'',cp:'ll',rtProv:'osrm',obs:['درخت','ساختمان / دیوار','جاده / معبر','رودخانه / کانال','تأسیسات موجود','حصار / گیت','شیب / ناهمواری','سایر'],
 tkAcc:30,tkStep:10,tkWake:true,fxEnd:1,fxPt:2,
 prxDist:30,prxMode:'enter',prxSound:'two',prxVol:.8,prxVib:true,prxHold:60,prxWake:true};
const S=(()=>{let o={};try{o=JSON.parse(localStorage.getItem('webgis_settings'))||{}}catch(e){}return Object.assign({},SET_DEF,o,{obs:Array.isArray(o.obs)&&o.obs.length?o.obs:SET_DEF.obs})})();
const setSave=()=>{try{localStorage.setItem('webgis_settings',JSON.stringify(S))}catch(e){}};
function setLoad(){
 document.querySelectorAll('#sSet [data-k]').forEach(el=>{
  const k=el.dataset.k,v=k==='cp'?$('cpFmt').value:S[k];
  if(el.type==='checkbox')el.checked=!!v;else if(el.dataset.t==='lines')el.value=(v||[]).join('\n');else el.value=v})}
document.querySelectorAll('#sSet [data-k]').forEach(el=>{
 el.onchange=()=>{
  const k=el.dataset.k;let v;
  if(el.type==='checkbox')v=el.checked;
  else if(el.dataset.t==='lines'){v=el.value.split('\n').map(s=>s.trim()).filter(Boolean);if(!v.length)v=SET_DEF.obs.slice()}
  else if(el.type==='number'||el.type==='range'){v=parseFloat(norm(el.value).replace(',','.'));const mn=parseFloat(el.min),mx=parseFloat(el.max);if(!isFinite(v)){setLoad();return}if(isFinite(mn))v=Math.max(mn,v);if(isFinite(mx))v=Math.min(mx,v)}
  else v=el.value.trim();
  if(k==='cp'){$('cpFmt').value=v;if($('cpFmt').onchange)$('cpFmt').onchange()}
  S[k]=v;setSave();setLoad();
  if(k==='theme')applyTheme();
  if(k==='prxDist'&&$('pxD'))$('pxD').value=v;
  if(k==='prxSound'||k==='prxVol')pxBeep('two')}});

/* ---------- Theme: white / dark / automatic (day = sun above horizon at the map position) ---------- */
function sunElev(lat,lon,t){const D=Math.PI/180,d=t/86400000+2440587.5-2451545.0,g=(357.529+0.98560028*d)%360,q=(280.459+0.98564736*d)%360,
 Lg=q+1.915*Math.sin(g*D)+0.020*Math.sin(2*g*D),e=23.439-0.00000036*d,dec=Math.asin(Math.sin(e*D)*Math.sin(Lg*D)),
 RA=Math.atan2(Math.cos(e*D)*Math.sin(Lg*D),Math.cos(Lg*D)),gm=(280.46061837+360.98564736629*d)%360,H=(gm+lon)*D-RA;
 return Math.asin(Math.sin(lat*D)*Math.sin(dec)+Math.cos(lat*D)*Math.cos(dec)*Math.cos(H))/D}
function themeEff(){
 const m=S.theme;if(m==='dark'||m==='light')return m;
 let c={lat:35.7,lng:51.4};try{c=map.getCenter()}catch(e){}
 return sunElev(c.lat,c.lng,Date.now())>-0.833?'light':'dark'}
function applyTheme(){
 const t=themeEff();document.documentElement.dataset.theme=t;
 const m=document.querySelector('meta[name=theme-color]');if(m)m.content=t==='dark'?'#1c1f25':'#0f5f4e';
 if(typeof guideTheme==='function')guideTheme()}
setInterval(()=>{if(S.theme==='auto')applyTheme()},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S.theme==='auto')applyTheme()});

/* ---------- System guide: guide.html shown inside the app (back arrow / hardware back returns) ---------- */
const GUIDE_DARK='html[data-theme="dark"]{--bg:#14161a;--card:#1d2127;--bd:#3a3f4a;--txt:#e8eaed;--mut:#a0a7b0;--warn:#3a2f1c;--warnb:#a8742a;--note:#1b2a3d;--noteb:#3f6c9f;--err:#3b2321;--errb:#a14f48;--pri:#6fc3a9}html[data-theme="dark"] nav.toc a,html[data-theme="dark"] h2 .ic{background:#26302c;color:#8fd8bf}html[data-theme="dark"] table.t{background:#1d2127}html[data-theme="dark"] table.t tr:nth-child(even) td{background:#222831}html[data-theme="dark"] table.t td:first-child{color:#8fd8bf}html[data-theme="dark"] .steps li,html[data-theme="dark"] .tile{background:#222831}html[data-theme="dark"] code,html[data-theme="dark"] kbd{background:#2d3139;color:#e8eaed}html[data-theme="dark"] .b-on{background:#1d3a2c;color:#8fe0b4}html[data-theme="dark"] .b-off{background:#4a2b2b;color:#ffb4ab}html[data-theme="dark"] .b-opt{background:#3a2f1c;color:#f0c27a}';
function guideTheme(){
 const fr=$('guideFrame');if(!fr)return;
 try{const d=fr.contentDocument;if(!d||!d.documentElement||!d.head)return;
  if(!d.getElementById('gdDark')){const st=d.createElement('style');st.id='gdDark';st.textContent=GUIDE_DARK;d.head.appendChild(st)}
  d.documentElement.dataset.theme=document.documentElement.dataset.theme||'light'}catch(e){}}
function guideLoad(){const fr=$('guideFrame');if(!fr.getAttribute('src')){fr.onload=guideTheme;fr.src='guide.html'}else guideTheme()}
applyTheme();
$('setReset').onclick=async()=>{if(!await dlg('همه تنظیمات به حالت پیش‌فرض برگردد؟'))return;Object.assign(S,SET_DEF,{obs:SET_DEF.obs.slice()});setSave();setLoad();applyTheme();$('cpFmt').value=S.cp;lsSet('webgis_cp',S.cp);toast('تنظیمات بازنشانی شد')};
