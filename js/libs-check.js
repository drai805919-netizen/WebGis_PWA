/* بررسی کتابخانه‌های لازم (Leaflet / Turf / JSZip): اگر در محیط بدون اینترنت پوشه‌ی lib کامل نباشد،
   به‌جای صفحه‌ی سفید، پیام روشن فارسی نشان داده می‌شود. */
(function(){
 var miss=[];
 if(!window.L)miss.push('Leaflet (نقشه)');
 if(!window.turf)miss.push('Turf (تحلیل مکانی)');
 if(!window.JSZip)miss.push('JSZip (KMZ / ZIP / Excel)');
 window.__libsMissing=miss;
 if(!miss.length)return;
 var fatal=!window.L;
 var box=document.createElement('div');
 box.dir='rtl';
 box.style.cssText='position:fixed;'+(fatal?'inset:0;display:flex;align-items:center;justify-content:center;background:rgba(15,25,20,.92)':'left:8px;right:8px;top:8px')+';z-index:99999;font:14px/1.9 Tahoma,sans-serif;color:#17261f';
 box.innerHTML='<div style="background:#fff;border-radius:14px;padding:16px 18px;max-width:440px;margin:auto;box-shadow:0 6px 24px rgba(0,0,0,.35)">'
  +'<b style="color:#a5281b">'+(fatal?'کتابخانه‌های لازم برای نقشه در دسترس نیست':'برخی کتابخانه‌ها در دسترس نیست')+'</b><br>'
  +'موارد ناموجود: '+miss.join('، ')+'<br>'
  +'این برنامه در شبکه‌ی بدون اینترنت به فایل‌های پوشه‌ی <code>lib</code> نیاز دارد. مدیر سامانه باید یک‌بار روی سیستم دارای اینترنت دستور <code dir="ltr">node tools/download-libs.js</code> را اجرا و پوشه‌ی <code>public/lib</code> را روی سرور داخلی کپی کند (راهنما ← «آنلاین و آفلاین»).<br>'
  +'<button type="button" style="margin-top:8px;padding:8px 18px;border:0;border-radius:10px;background:#1f6f5c;color:#fff;font:inherit" onclick="'+(fatal?'location.reload()':'this.parentNode.parentNode.remove()')+'">'+(fatal?'تلاش دوباره':'متوجه شدم')+'</button></div>';
 var add=function(){document.body.appendChild(box)};
 if(document.body)add();else document.addEventListener('DOMContentLoaded',add);
})();
