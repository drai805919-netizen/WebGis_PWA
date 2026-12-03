/* ---------- PWA ---------- */
(async()=>{
 try{await DB.open();const all=(await DB.all()).sort((a,b)=>a.id-b.id);
  all.forEach(o=>{lid=Math.max(lid,o.id);const ch=migDates(o.geo)+normGC(o.geo),L_=mkLayer(o.name,o.geo,o.user,o);if(ch)saveL(L_)});
  userL=layers.find(l=>l.user&&l.name==='نشانگرهای من')||null;editL=layers.find(l=>l.user&&l.name==='ویرایش‌ها')||null;renderList();
  PH.migAll().then(n=>{if(n)toast(n+' عکس به مخزن جداگانه‌ی عکس منتقل شد (حجم لایه‌ها کم شد)',6000)}).catch(()=>{});
  tkRecover().catch(()=>{});
  if(all.length)toast('لایه‌های ذخیره‌شده بازیابی شد ('+all.length+')');
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
 }catch(e){toast('ذخیره‌سازی دائمی در دسترس نیست: '+e.message,6000)}})();
let dip=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();dip=e;$('inst').hidden=false});
$('inst').onclick=async()=>{if(!dip)return;dip.prompt();await dip.userChoice;dip=null;$('inst').hidden=true};
if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').then(r=>{r.onupdatefound=()=>{const w=r.installing;if(w)w.onstatechange=()=>{if(w.state==='activated'&&navigator.serviceWorker.controller)toast('نسخه جدید فعال شد؛ برنامه را ببندید و دوباره باز کنید',9000)}}}).catch(()=>{}));
